import { BADGE_BACKGROUND_COLOR, getTabStorageKey } from "../shared/constants";
import type { DetectedVideo, ExtensionMessage, ExtensionSettings } from "../shared/types";
import {
  clearDetectedVideos,
  createDetectedVideo,
  loadDetectedVideos,
  mergeDetectedVideos,
  saveDetectedVideos,
  scrapedToDetected,
} from "../features/detection/detection-store";
import { DEFAULT_SETTINGS, loadSettings, normalizeSettings } from "../features/settings/settings";
import { subscribeToLocalChanges } from "../lib/chrome-storage";
import { STORAGE_KEYS } from "../shared/constants";

const videosByTab = new Map<number, DetectedVideo[]>();
let currentSettings: ExtensionSettings = { ...DEFAULT_SETTINGS };

async function getVideosForTab(tabId: number): Promise<DetectedVideo[]> {
  const cached = videosByTab.get(tabId);
  if (cached) return cached;
  const stored = await loadDetectedVideos(tabId);
  videosByTab.set(tabId, stored);
  return stored;
}

async function updateBadge(tabId: number): Promise<void> {
  const videos = videosByTab.get(tabId) ?? [];
  const text = currentSettings.showBadge && videos.length > 0 ? String(videos.length) : "";
  await chrome.action.setBadgeText({ tabId, text });
  await chrome.action.setBadgeBackgroundColor({
    tabId,
    color: BADGE_BACKGROUND_COLOR,
  });
}

async function addVideosToTab(tabId: number, incoming: DetectedVideo[]): Promise<void> {
  if (incoming.length === 0) return;
  const existing = await getVideosForTab(tabId);
  const merged = mergeDetectedVideos(existing, incoming);
  if (merged.length === existing.length) return;
  videosByTab.set(tabId, merged);
  await saveDetectedVideos(tabId, merged);
  await updateBadge(tabId);
}

async function clearVideosForTab(tabId: number): Promise<void> {
  videosByTab.set(tabId, []);
  await clearDetectedVideos(tabId);
  await updateBadge(tabId);
}

function isTabId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

async function handleMessage(
  message: ExtensionMessage,
  sendResponse: (response: { success: boolean; videos?: DetectedVideo[] }) => void,
): Promise<void> {
  if (message.action === "addScrapedVideos" && isTabId(message.tabId)) {
    const videos = scrapedToDetected(message.videos ?? [], "dom");
    await addVideosToTab(message.tabId, videos);
    sendResponse({ success: true });
    return;
  }
  if (message.action === "clearDetectedVideos" && isTabId(message.tabId)) {
    await clearVideosForTab(message.tabId);
    sendResponse({ success: true });
    return;
  }
  if (message.action === "getDetectedVideos" && isTabId(message.tabId)) {
    const videos = await getVideosForTab(message.tabId);
    sendResponse({ success: true, videos });
    return;
  }
  sendResponse({ success: false });
}

/** Initialize settings cache and keep it in sync with popup changes. */
async function initialize(): Promise<void> {
  currentSettings = await loadSettings();
  subscribeToLocalChanges((changes) => {
    const settingsChange = changes[STORAGE_KEYS.settings];
    if (settingsChange) {
      const previousShowBadge = currentSettings.showBadge;
      currentSettings = normalizeSettings(settingsChange.newValue);
      if (previousShowBadge !== currentSettings.showBadge) {
        for (const tabId of videosByTab.keys()) {
          void updateBadge(tabId).catch((error: unknown) => {
            console.warn("Failed to refresh badge", error);
          });
        }
      }
    }
    // Evict cache entries cleared externally (e.g. by the popup).
    for (const [tabId, videos] of videosByTab) {
      const change = changes[getTabStorageKey(tabId)];
      if (change && JSON.stringify(change.newValue ?? []) !== JSON.stringify(videos)) {
        videosByTab.set(tabId, (change.newValue as DetectedVideo[] | undefined) ?? []);
      }
    }
  });
}

void initialize().catch((error: unknown) => {
  console.warn("Blob Video Downloader: failed to initialize settings", error);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  videosByTab.delete(tabId);
  void clearDetectedVideos(tabId).catch((error: unknown) => {
    console.warn("Failed to clean up tab storage", error);
  });
});

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0 || !currentSettings.autoClearOnNavigate) return;
  void clearVideosForTab(details.tabId).catch((error: unknown) => {
    console.warn("Failed to auto-clear detected videos", error);
  });
});

// Network sniffing: record media requests the page makes in the background.
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const { url, tabId } = details;
    if (!isTabId(tabId)) return;
    const video = createDetectedVideo(url, "", "network");
    if (!video) return;
    void addVideosToTab(tabId, [video]).catch((error: unknown) => {
      console.warn("Failed to record detected video", error);
    });
  },
  { urls: ["<all_urls>"] },
);

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  void handleMessage(message as ExtensionMessage, sendResponse).catch((error: unknown) => {
    console.warn("Failed to handle extension message", error);
    sendResponse({ success: false });
  });
  return true;
});
