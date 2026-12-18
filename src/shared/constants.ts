/** Centralized configuration. Read once, then passed around as parameters. */
export const STORAGE_KEYS = {
  settings: "settings",
  history: "downloadHistory",
} as const;

/** Per-tab detected-video lists live under `tabVideos:<tabId>`. */
export function getTabStorageKey(tabId: number): string {
  return `tabVideos:${tabId}`;
}

/** Toolbar badge color (zinc-900-friendly indigo accent). */
export const BADGE_BACKGROUND_COLOR = "#6366f1";

/** Segment download limits and timeouts. */
export const LIMITS = {
  minConcurrency: 1,
  maxConcurrency: 10,
  defaultConcurrency: 5,
  maxRetries: 3,
  defaultRetries: 1,
  minHistoryLimit: 10,
  maxHistoryLimit: 500,
  defaultHistoryLimit: 100,
  /** Abort a single network request after this long. */
  requestTimeoutMs: 30_000,
  /** Base delay for exponential retry backoff. */
  retryBaseDelayMs: 300,
} as const;

/** File extension used when saving a stream of the given type. */
export const EXTENSION_BY_TYPE = {
  HLS: "ts",
  MP4: "mp4",
  WEBM: "webm",
  OGG: "ogg",
  DASH: "mpd",
  UNKNOWN: "mp4",
} as const;
