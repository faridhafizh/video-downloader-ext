/** Shared domain types used by the background worker, popup, and tests. */

export type VideoType = "HLS" | "MP4" | "WEBM" | "OGG" | "DASH" | "UNKNOWN";

export type DetectionSource = "network" | "dom";

/** A video stream detected on the active page. `url` is its stable identity. */
export interface DetectedVideo {
  id: string;
  url: string;
  title: string;
  type: VideoType;
  fileName: string;
  detectedAt: number;
  source: DetectionSource;
}

/** Shape returned by the DOM scraper injected into the page. */
export interface ScrapedVideo {
  url: string;
  title: string;
}

export type DownloadStatus = "completed" | "failed" | "cancelled";

/** One entry in the persisted download history. */
export interface DownloadRecord {
  id: string;
  url: string;
  title: string;
  type: VideoType;
  fileName: string;
  status: DownloadStatus;
  sizeBytes: number | null;
  completedAt: number;
}

export type PreferredQuality = "highest" | "lowest";

/** User-configurable extension settings (persisted in chrome.storage.local). */
export interface ExtensionSettings {
  /** Parallel segment downloads per HLS stream. */
  concurrency: number;
  /** Automatic retries per segment on transient failure. */
  maxRetries: number;
  /** Clear the detected list when the main frame navigates to a new page. */
  autoClearOnNavigate: boolean;
  /** Show the detected-video count as the toolbar badge. */
  showBadge: boolean;
  /** Ask where to save via the browser save-as dialog. */
  saveAsDialog: boolean;
  /** Maximum number of history entries kept. */
  historyLimit: number;
  /** Which HLS variant to pick when the user has not chosen one. */
  preferredQuality: PreferredQuality;
}

/** Messages exchanged between the popup and the background service worker. */
export type ExtensionMessage =
  | { action: "addScrapedVideos"; tabId: number; videos: ScrapedVideo[] }
  | { action: "clearDetectedVideos"; tabId: number }
  | { action: "getDetectedVideos"; tabId: number };

export interface ExtensionMessageResponse {
  success: boolean;
  videos?: DetectedVideo[];
}
