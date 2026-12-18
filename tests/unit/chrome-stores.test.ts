// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearDetectedVideos,
  loadDetectedVideos,
  saveDetectedVideos,
} from "../../src/features/detection/detection-store";
import type { DetectedVideo } from "../../src/shared/types";
import {
  appendHistoryRecord,
  clearHistory,
  createDownloadRecord,
  loadHistory,
} from "../../src/features/history/history-store";
import { loadSettings, saveSettings } from "../../src/features/settings/settings";
import {
  getLocalValue,
  removeLocalValue,
  setLocalValue,
  subscribeToLocalChanges,
} from "../../src/lib/chrome-storage";
import { downloadBlob, downloadWithBrowser } from "../../src/lib/downloads";
import { sendMessage } from "../../src/lib/messaging";

interface ChromeMock {
  store: Map<string, unknown>;
  listeners: ((changes: Record<string, unknown>) => void)[];
  downloadBehavior: { fail: boolean };
}

let mock: ChromeMock;
let removeListenerMock: ReturnType<typeof vi.fn>;

function installChromeMock(): void {
  mock = {
    store: new Map(),
    listeners: [],
    downloadBehavior: { fail: false },
  };
  removeListenerMock = vi.fn();
  const chromeMock = {
    storage: {
      local: {
        get: (key: string) => Promise.resolve({ [key]: mock.store.get(key) }),
        set: (items: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(items)) {
            mock.store.set(key, value);
          }
          return Promise.resolve();
        },
        remove: (key: string) => {
          mock.store.delete(key);
          return Promise.resolve();
        },
      },
      onChanged: {
        addListener: (listener: (changes: Record<string, unknown>) => void) => {
          mock.listeners.push(listener);
        },
        removeListener: removeListenerMock,
      },
    },
    runtime: {
      id: "test-extension-id",
      lastError: undefined as { message?: string } | undefined,
      sendMessage: vi.fn(() => Promise.resolve({ success: true })),
    },
    downloads: {
      download: (_options: chrome.downloads.DownloadOptions, callback?: (id: number) => void) => {
        if (mock.downloadBehavior.fail) {
          chromeMock.runtime.lastError = { message: "disk full" };
          callback?.(0);
          return 0;
        }
        callback?.(42);
        return 42;
      },
    },
  };
  vi.stubGlobal("chrome", chromeMock);
}

const sampleVideo: DetectedVideo = {
  id: "https://example.com/a.mp4",
  url: "https://example.com/a.mp4",
  title: "A",
  type: "MP4",
  fileName: "",
  detectedAt: 1,
  source: "network",
};

beforeEach(() => {
  installChromeMock();
});

describe("chrome-storage wrappers", () => {
  it("round-trips values through local storage", async () => {
    await setLocalValue("k", { v: 1 });
    await expect(getLocalValue("k")).resolves.toEqual({ v: 1 });
    await removeLocalValue("k");
    await expect(getLocalValue("k")).resolves.toBeUndefined();
  });

  it("subscribes and unsubscribes change listeners", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToLocalChanges(listener);
    expect(mock.listeners).toHaveLength(1);
    unsubscribe();
    expect(removeListenerMock).toHaveBeenCalledWith(listener);
  });
});

describe("detection store persistence", () => {
  it("loads an empty list, saves, and clears per tab", async () => {
    await expect(loadDetectedVideos(7)).resolves.toEqual([]);
    await saveDetectedVideos(7, [sampleVideo]);
    await expect(loadDetectedVideos(7)).resolves.toEqual([sampleVideo]);
    await clearDetectedVideos(7);
    await expect(loadDetectedVideos(7)).resolves.toEqual([]);
  });
});

describe("history store persistence", () => {
  it("appends newest-first, trims to the limit, and clears", async () => {
    const first = createDownloadRecord(sampleVideo, "completed", "a.mp4", 10);
    const second = createDownloadRecord(
      { ...sampleVideo, url: "https://example.com/b.mp4", id: "https://example.com/b.mp4" },
      "failed",
      "b.mp4",
      null,
    );
    await appendHistoryRecord(first, 100);
    const afterSecond = await appendHistoryRecord(second, 1);
    expect(afterSecond).toEqual([second]);
    await expect(loadHistory()).resolves.toEqual([second]);
    await clearHistory();
    await expect(loadHistory()).resolves.toEqual([]);
  });
});

describe("settings persistence", () => {
  it("loads defaults when empty and normalizes on save", async () => {
    expect((await loadSettings()).concurrency).toBe(5);
    await saveSettings({ ...(await loadSettings()), concurrency: 999 });
    expect((await loadSettings()).concurrency).toBe(10);
  });
});

describe("messaging", () => {
  it("returns the typed success response", async () => {
    await expect(sendMessage({ action: "getDetectedVideos", tabId: 1 })).resolves.toEqual({
      success: true,
    });
  });

  it("falls back to success when the response has no success field", async () => {
    vi.mocked(chrome.runtime.sendMessage).mockResolvedValueOnce("plain");
    await expect(sendMessage({ action: "clearDetectedVideos", tabId: 1 })).resolves.toEqual({
      success: true,
    });
  });
});

describe("downloads wrapper", () => {
  it("resolves with the download id", async () => {
    await expect(
      downloadWithBrowser({ url: "https://example.com/a.mp4", fileName: "a.mp4", saveAs: false }),
    ).resolves.toBe(42);
  });

  it("rejects with the Chrome error message", async () => {
    mock.downloadBehavior.fail = true;
    await expect(
      downloadWithBrowser({ url: "https://example.com/a.mp4", fileName: "a.mp4", saveAs: false }),
    ).rejects.toThrow(/disk full/);
  });

  it("downloads a blob via an object URL", async () => {
    await expect(downloadBlob(new Blob(["hello"]), "hello.txt", false)).resolves.toBe(42);
  });
});
