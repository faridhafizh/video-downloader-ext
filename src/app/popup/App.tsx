import { useEffect, useRef, useState } from "preact/hooks";
import { CheckCheck, Clapperboard, Download, Loader2, X } from "lucide-preact";
import { scrapeVideosFromDOM } from "../../background/dom-scraper";
import {
  appendHistoryRecord,
  clearHistory,
  createDownloadRecord,
  loadHistory,
} from "../../features/history/history-store";
import { loadDetectedVideos } from "../../features/detection/detection-store";
import { HlsDownloader, fetchHlsVariants } from "../../features/download/hls-downloader";
import { loadSettings, normalizeSettings, saveSettings } from "../../features/settings/settings";
import { getTabStorageKey, STORAGE_KEYS } from "../../shared/constants";
import type { DetectedVideo, DownloadRecord, ExtensionSettings } from "../../shared/types";
import { buildDownloadFileName } from "../../shared/utils/filename";
import { cn } from "../../shared/utils/cn";
import { Button } from "../../shared/ui/button";
import { downloadBlob, downloadWithBrowser } from "../../lib/downloads";
import { sendMessage } from "../../lib/messaging";
import { isExtensionContext, subscribeToLocalChanges } from "../../lib/chrome-storage";
import { Header } from "./components/Header";
import { EmptyState } from "./components/EmptyState";
import { HistoryPanel } from "./components/HistoryPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { VideoCard, type DownloadUiState, type VariantsState } from "./components/VideoCard";
import { Progress } from "../../shared/ui/progress";

type PopupTab = "detected" | "history" | "settings";

const TABS: { id: PopupTab; label: string }[] = [
  { id: "detected", label: "Detected" },
  { id: "history", label: "History" },
  { id: "settings", label: "Settings" },
];

export function App() {
  const [activeTab, setActiveTab] = useState<PopupTab>("detected");
  const [videos, setVideos] = useState<DetectedVideo[]>([]);
  const [history, setHistory] = useState<DownloadRecord[]>([]);
  const [settings, setSettings] = useState<ExtensionSettings>(() => normalizeSettings(undefined));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [downloads, setDownloads] = useState<Record<string, DownloadUiState>>({});
  const [variantsByVideo, setVariantsByVideo] = useState<Record<string, VariantsState>>({});
  const [qualityByVideo, setQualityByVideo] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeTabIdRef = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const downloadersRef = useRef(new Map<string, HlsDownloader>());

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let isCancelled = false;

    const initialize = async (): Promise<void> => {
      if (!isExtensionContext()) {
        // `npm run dev` preview outside a browser extension context.
        setIsLoading(false);
        return;
      }
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
          setNotice("Active tab not found. Open a web page and try again.");
          setIsLoading(false);
          return;
        }
        activeTabIdRef.current = tab.id;
        const tabId = tab.id;

        const [loadedSettings, loadedHistory, loadedVideos] = await Promise.all([
          loadSettings(),
          loadHistory(),
          loadDetectedVideos(tabId),
        ]);
        if (isCancelled) return;
        setSettings(loadedSettings);
        setHistory(loadedHistory);
        setVideos(loadedVideos);

        unsubscribe = subscribeToLocalChanges((changes) => {
          if (changes[getTabStorageKey(tabId)]) {
            const next: unknown = changes[getTabStorageKey(tabId)]?.newValue;
            setVideos(Array.isArray(next) ? (next as DetectedVideo[]) : []);
          }
          if (changes[STORAGE_KEYS.history]) {
            const next: unknown = changes[STORAGE_KEYS.history]?.newValue;
            setHistory(Array.isArray(next) ? (next as DownloadRecord[]) : []);
          }
          if (changes[STORAGE_KEYS.settings]) {
            setSettings(normalizeSettings(changes[STORAGE_KEYS.settings]?.newValue));
          }
        });

        await scrapeActiveTab(tabId);
      } catch (error) {
        console.warn("Failed to initialize popup", error);
        if (!isCancelled) {
          setNotice("Could not read this page. Try reloading the tab.");
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    void initialize();
    return () => {
      isCancelled = true;
      unsubscribe?.();
    };
  }, []);

  async function scrapeActiveTab(tabId: number): Promise<void> {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: scrapeVideosFromDOM,
      });
      const scraped = results.flatMap((result) =>
        Array.isArray(result.result?.videos) ? result.result.videos : [],
      );
      if (scraped.length > 0) {
        await sendMessage({ action: "addScrapedVideos", tabId, videos: scraped });
      }
    } catch (error) {
      // Expected on chrome:// and other restricted pages.
      console.warn("DOM scan unavailable on this page", error);
    }
  }

  const handleSettingsChange = (partial: Partial<ExtensionSettings>): void => {
    const next = normalizeSettings({ ...settingsRef.current, ...partial });
    setSettings(next);
    void saveSettings(next).catch((error: unknown) => {
      console.warn("Failed to save settings", error);
      setNotice("Settings could not be saved.");
    });
  };

  const toggleSelected = (url: string, checked: boolean): void => {
    setSelectedIds((current) =>
      checked ? [...new Set([...current, url])] : current.filter((id) => id !== url),
    );
  };

  const handleClearDetected = (): void => {
    for (const downloader of downloadersRef.current.values()) {
      downloader.cancel();
    }
    downloadersRef.current.clear();
    setDownloads({});
    setSelectedIds([]);
    setVideos([]);
    const tabId = activeTabIdRef.current;
    if (tabId !== null) {
      void sendMessage({ action: "clearDetectedVideos", tabId }).catch((error: unknown) => {
        console.warn("Failed to clear detected videos", error);
      });
    }
  };

  const handleLoadVariants = (video: DetectedVideo): void => {
    setVariantsByVideo((current) => {
      const existing = current[video.url];
      if (existing && existing.status !== "idle" && existing.status !== "error") {
        return current;
      }
      return { ...current, [video.url]: { status: "loading" } };
    });
    void fetchHlsVariants(video.url)
      .then((variants) => {
        setVariantsByVideo((current) => ({
          ...current,
          [video.url]: { status: "ready", variants },
        }));
      })
      .catch((error: unknown) => {
        setVariantsByVideo((current) => ({
          ...current,
          [video.url]: {
            status: "error",
            message: error instanceof Error ? error.message : "Could not load qualities.",
          },
        }));
      });
  };

  const setDownloadState = (url: string, state: DownloadUiState | undefined): void => {
    setDownloads((current) => {
      if (!state) {
        const next = { ...current };
        delete next[url];
        return next;
      }
      return { ...current, [url]: state };
    });
  };

  const recordOutcome = async (
    video: DetectedVideo,
    status: "completed" | "failed" | "cancelled",
    fileName: string,
    sizeBytes: number | null,
  ): Promise<void> => {
    const record = createDownloadRecord(video, status, fileName, sizeBytes);
    try {
      const next = await appendHistoryRecord(record, settingsRef.current.historyLimit);
      setHistory(next);
    } catch (error) {
      console.warn("Failed to record download history", error);
    }
  };

  /** Download one video. Always resolves; failures are reported via UI + history. */
  const downloadVideo = (video: DetectedVideo, fallbackIndex: number): Promise<void> => {
    if (downloads[video.url]) return Promise.resolve();
    const fileName = buildDownloadFileName(video, fallbackIndex);
    const currentSettings = settingsRef.current;

    if (video.type === "HLS") {
      return downloadHls(video, fileName, currentSettings);
    }
    return downloadDirect(video, fileName, currentSettings.saveAsDialog);
  };

  const downloadDirect = async (
    video: DetectedVideo,
    fileName: string,
    saveAs: boolean,
  ): Promise<void> => {
    setDownloadState(video.url, { statusText: "Starting download…", percent: 10 });
    try {
      await downloadWithBrowser({ url: video.url, fileName, saveAs });
      await recordOutcome(video, "completed", fileName, null);
    } catch (error) {
      await recordOutcome(video, "failed", fileName, null);
      setNotice(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setDownloadState(video.url, undefined);
      setSelectedIds((current) => current.filter((id) => id !== video.url));
    }
  };

  const downloadHls = (
    video: DetectedVideo,
    fileName: string,
    currentSettings: ExtensionSettings,
  ): Promise<void> => {
    const qualityValue = qualityByVideo[video.url];
    const downloader = new HlsDownloader({
      url: video.url,
      fileName,
      concurrency: currentSettings.concurrency,
      maxRetries: currentSettings.maxRetries,
      preferredQuality: currentSettings.preferredQuality,
      ...(qualityValue && qualityValue !== "auto" ? { variantUrl: qualityValue } : {}),
      onProgress: ({ statusText, percent }) => {
        setDownloadState(video.url, { statusText, percent });
      },
      saveFile: async (blob, name) => {
        await downloadBlob(blob, name, currentSettings.saveAsDialog);
      },
    });
    downloadersRef.current.set(video.url, downloader);
    setDownloadState(video.url, { statusText: "Initializing…", percent: 0 });

    return downloader
      .start()
      .then(async (sizeBytes) => {
        const wasCancelled = downloader.isCancelledDownload;
        await recordOutcome(
          video,
          wasCancelled ? "cancelled" : "completed",
          fileName,
          wasCancelled ? null : sizeBytes,
        );
      })
      .catch(async (error: unknown) => {
        await recordOutcome(video, "failed", fileName, null);
        setNotice(error instanceof Error ? error.message : "Download failed.");
      })
      .finally(() => {
        downloadersRef.current.delete(video.url);
        setDownloadState(video.url, undefined);
        setSelectedIds((current) => current.filter((id) => id !== video.url));
      });
  };

  const handleDownloadSelected = async (): Promise<void> => {
    if (isBatchRunning) return;
    const selectedVideos = videos.filter((video) => selectedIds.includes(video.id));
    if (selectedVideos.length === 0) return;
    setIsBatchRunning(true);
    try {
      // Sequential on purpose: HLS downloads already parallelize internally,
      // and running several at once would thrash the connection.
      for (const [index, video] of selectedVideos.entries()) {
        await downloadVideo(video, index);
      }
    } finally {
      setIsBatchRunning(false);
    }
  };

  const handleRedownload = (record: DownloadRecord): void => {
    const video: DetectedVideo = {
      id: record.url,
      url: record.url,
      title: record.title,
      type: record.type,
      fileName: record.fileName,
      detectedAt: record.completedAt,
      source: "network",
    };
    setNotice(`Downloading “${record.title}”…`);
    void downloadVideo(video, 0).then(() => {
      setNotice(null);
    });
  };

  const handleClearHistory = (): void => {
    setHistory([]);
    void clearHistory().catch((error: unknown) => {
      console.warn("Failed to clear history", error);
      setNotice("History could not be cleared.");
    });
  };

  const activeDownloadEntries = Object.entries(downloads);
  const allSelected = videos.length > 0 && videos.every((video) => selectedIds.includes(video.id));

  return (
    <div className="flex max-h-[600px] flex-col">
      <Header detectedCount={videos.length} onClearDetected={handleClearDetected} />

      <div className="px-4 pt-3">
        <div
          role="tablist"
          aria-label="Blob Downloader sections"
          className="grid grid-cols-3 rounded-lg bg-muted p-1"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
              }}
              className={cn(
                "h-7 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                activeTab === tab.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.id === "detected" && videos.length > 0 && (
                <span className="ml-1 tabular-nums text-muted-foreground">{videos.length}</span>
              )}
              {tab.id === "history" && history.length > 0 && (
                <span className="ml-1 tabular-nums text-muted-foreground">{history.length}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="px-4 pt-3">
          <p
            role="alert"
            className="flex items-start justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] leading-snug text-destructive"
          >
            <span>{notice}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              className="shrink-0 hover:opacity-70"
              onClick={() => {
                setNotice(null);
              }}
            >
              <X className="size-3.5" />
            </button>
          </p>
        </div>
      )}

      {activeTab !== "detected" && activeDownloadEntries.length > 0 && (
        <div className="px-4 pt-3">
          <div className="space-y-1.5 rounded-md border bg-secondary/50 px-2.5 py-2">
            <p className="truncate text-[11px] text-muted-foreground">
              {activeDownloadEntries[0]?.[1].statusText}
            </p>
            <Progress
              value={activeDownloadEntries[0]?.[1].percent ?? 0}
              ariaLabel="Active download progress"
            />
          </div>
        </div>
      )}

      <main className="popup-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Scanning page…
          </div>
        ) : activeTab === "detected" ? (
          videos.length === 0 ? (
            <EmptyState
              icon={Clapperboard}
              title="No downloadable videos found"
              description="Play a video on this page, then reopen the popup. Streams are detected from the network and the page itself."
            />
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Videos on this page</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-[11px] text-muted-foreground"
                  onClick={() => {
                    setSelectedIds(allSelected ? [] : videos.map((video) => video.id));
                  }}
                >
                  <CheckCheck className="size-3.5" />
                  {allSelected ? "Deselect all" : "Select all"}
                </Button>
              </div>
              {videos.map((video, index) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  selected={selectedIds.includes(video.id)}
                  downloadState={downloads[video.url]}
                  variantsState={variantsByVideo[video.url] ?? { status: "idle" }}
                  qualityValue={qualityByVideo[video.url] ?? "auto"}
                  onToggleSelected={(checked) => {
                    toggleSelected(video.url, checked);
                  }}
                  onDownload={() => {
                    void downloadVideo(video, index);
                  }}
                  onCancelDownload={() => {
                    downloadersRef.current.get(video.url)?.cancel();
                  }}
                  onLoadVariants={() => {
                    handleLoadVariants(video);
                  }}
                  onQualityChange={(variantUrl) => {
                    setQualityByVideo((current) => ({
                      ...current,
                      [video.url]: variantUrl,
                    }));
                  }}
                />
              ))}
            </div>
          )
        ) : activeTab === "history" ? (
          <HistoryPanel
            records={history}
            onClearHistory={handleClearHistory}
            onRedownload={handleRedownload}
          />
        ) : (
          <SettingsPanel settings={settings} onSettingsChange={handleSettingsChange} />
        )}
      </main>

      {activeTab === "detected" && selectedIds.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
          <p className="text-xs text-muted-foreground">{selectedIds.length} selected</p>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs"
              disabled={isBatchRunning}
              onClick={() => {
                setSelectedIds([]);
              }}
            >
              Clear
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs"
              disabled={isBatchRunning}
              onClick={() => {
                void handleDownloadSelected();
              }}
            >
              {isBatchRunning ? <Loader2 className="animate-spin" /> : <Download />}
              Download selected
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
