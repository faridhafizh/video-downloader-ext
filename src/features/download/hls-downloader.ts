import { LIMITS } from "../../shared/constants";
import type { PreferredQuality } from "../../shared/types";
import { concatArrayBuffers, decryptSegment } from "./hls-crypto";
import {
  isMasterPlaylist,
  parseMasterPlaylist,
  parseMediaPlaylist,
  pickVariant,
  type HlsSegment,
} from "./hls-parser";

/** Domain error so callers can distinguish download failures from bugs. */
export class HlsDownloadError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "HlsDownloadError";
  }
}

export interface HlsProgress {
  statusText: string;
  percent: number;
}

export interface HlsDownloaderOptions {
  url: string;
  fileName: string;
  concurrency: number;
  maxRetries: number;
  preferredQuality: PreferredQuality;
  /** Explicit variant URL chosen by the user; overrides preferredQuality. */
  variantUrl?: string;
  onProgress: (progress: HlsProgress) => void;
  /** Persist the merged blob. Injected so the core stays free of Chrome APIs. */
  saveFile: (blob: Blob, fileName: string) => Promise<void>;
  fetchFn?: typeof fetch;
  delayFn?: (ms: number) => Promise<void>;
}

const defaultDelay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });

/**
 * Downloads an HLS stream: resolves the master playlist, fetches segments
 * with bounded concurrency and retries, decrypts AES-128 segments, then
 * merges everything into a single `.ts` blob handed to `saveFile`.
 */
export class HlsDownloader {
  private readonly options: HlsDownloaderOptions;
  private readonly fetchFn: typeof fetch;
  private readonly delayFn: (ms: number) => Promise<void>;
  private isCancelled = false;
  private readonly activeRequests = new Set<AbortController>();

  public constructor(options: HlsDownloaderOptions) {
    this.options = options;
    this.fetchFn = options.fetchFn ?? fetch.bind(globalThis);
    this.delayFn = options.delayFn ?? defaultDelay;
  }

  /** Whether `cancel()` has been called for this download. */
  public get isCancelledDownload(): boolean {
    return this.isCancelled;
  }

  /** Abort every in-flight request. The popup's Cancel button calls this. */
  public cancel(): void {
    this.isCancelled = true;
    for (const controller of this.activeRequests) {
      controller.abort();
    }
    this.activeRequests.clear();
  }

  /** Run the download. Resolves with the merged size in bytes. */
  public async start(): Promise<number> {
    try {
      const mediaPlaylist = await this.resolveMediaPlaylist();
      const segments = this.loadSegments(mediaPlaylist);
      const keyBuffer = await this.loadEncryptionKey(segments);
      const buffers = await this.downloadSegments(segments, keyBuffer);
      this.ensureNotCancelled();
      this.report("Merging video streams…", 92);
      const merged = concatArrayBuffers(buffers);
      this.report("Saving file…", 97);
      await this.options.saveFile(
        new Blob([merged], { type: "video/mp2t" }),
        this.options.fileName,
      );
      this.report("Complete!", 100);
      return merged.byteLength;
    } catch (error) {
      if (this.isCancelled) {
        this.report("Cancelled", 0);
        return 0;
      }
      throw error instanceof HlsDownloadError
        ? error
        : new HlsDownloadError(error instanceof Error ? error.message : "Unknown error");
    }
  }

  private report(statusText: string, percent: number): void {
    this.options.onProgress({ statusText, percent });
  }

  private ensureNotCancelled(): void {
    if (this.isCancelled) {
      throw new HlsDownloadError("Cancelled");
    }
  }

  private createRequestController(): AbortController {
    const controller = new AbortController();
    const timeoutSignal = AbortSignal.timeout(LIMITS.requestTimeoutMs);
    timeoutSignal.addEventListener("abort", () => {
      controller.abort(timeoutSignal.reason);
    });
    this.activeRequests.add(controller);
    return controller;
  }

  private async fetchText(url: string): Promise<string> {
    const controller = this.createRequestController();
    try {
      const response = await this.fetchFn(url, { signal: controller.signal });
      if (!response.ok) {
        throw new HlsDownloadError(`Failed to load playlist (${url}): HTTP ${response.status}`);
      }
      return await response.text();
    } catch (error) {
      if (this.isCancelled) throw new HlsDownloadError("Cancelled");
      throw error instanceof HlsDownloadError
        ? error
        : new HlsDownloadError(`Failed to load playlist (${url}): ${String(error)}`);
    } finally {
      this.activeRequests.delete(controller);
    }
  }

  /** Fetch the playlist the user picked and reduce master -> media playlist. */
  private async resolveMediaPlaylist(): Promise<{ url: string; text: string }> {
    const startUrl = this.options.variantUrl ?? this.options.url;
    this.report("Fetching playlist…", 0);
    const playlistText = await this.fetchText(startUrl);
    if (!playlistText.includes("#EXTM3U")) {
      throw new HlsDownloadError(`Not a valid HLS playlist (missing #EXTM3U): ${startUrl}`);
    }
    if (!isMasterPlaylist(playlistText)) {
      return { url: startUrl, text: playlistText };
    }
    this.report("Parsing master playlist…", 5);
    const variants = parseMasterPlaylist(playlistText, startUrl);
    const chosen = pickVariant(variants, this.options.preferredQuality);
    if (!chosen) return { url: startUrl, text: playlistText };
    this.report("Fetching selected quality…", 10);
    const mediaText = await this.fetchText(chosen.url);
    return { url: chosen.url, text: mediaText };
  }

  private loadSegments(mediaPlaylist: { url: string; text: string }): HlsSegment[] {
    this.report("Parsing playlist segments…", 15);
    const { segments } = parseMediaPlaylist(mediaPlaylist.text, mediaPlaylist.url);
    for (const segment of segments) {
      if (segment.keyInfo && segment.keyInfo.method !== "AES-128") {
        throw new HlsDownloadError(`Unsupported encryption method: ${segment.keyInfo.method}`);
      }
    }
    if (segments.length === 0) {
      throw new HlsDownloadError("No media segments found in this HLS stream.");
    }
    return segments;
  }

  /** Fetch the AES-128 key once; every encrypted segment shares it. */
  private async loadEncryptionKey(segments: HlsSegment[]): Promise<ArrayBuffer | null> {
    const keyUri = segments.find((segment) => segment.keyInfo?.uri)?.keyInfo?.uri;
    if (!keyUri) return null;
    this.report("Fetching decryption key…", 20);
    const controller = this.createRequestController();
    try {
      const response = await this.fetchFn(keyUri, { signal: controller.signal });
      if (!response.ok) {
        throw new HlsDownloadError(`Failed to load decryption key: HTTP ${response.status}`);
      }
      return await response.arrayBuffer();
    } finally {
      this.activeRequests.delete(controller);
    }
  }

  private async downloadSegmentWithRetry(
    segment: HlsSegment,
    keyBuffer: ArrayBuffer | null,
  ): Promise<ArrayBuffer> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.options.maxRetries; attempt += 1) {
      this.ensureNotCancelled();
      const controller = this.createRequestController();
      try {
        const response = await this.fetchFn(segment.url, { signal: controller.signal });
        if (!response.ok) {
          throw new HlsDownloadError(`HTTP ${response.status} while fetching a segment`);
        }
        let buffer = await response.arrayBuffer();
        if (keyBuffer && segment.keyInfo?.uri) {
          buffer = await decryptSegment(buffer, keyBuffer, segment);
        }
        return buffer;
      } catch (error) {
        if (this.isCancelled) throw new HlsDownloadError("Cancelled");
        lastError = error;
        if (attempt < this.options.maxRetries) {
          await this.delayFn(LIMITS.retryBaseDelayMs * 2 ** attempt);
        }
      } finally {
        this.activeRequests.delete(controller);
      }
    }
    throw new HlsDownloadError(
      `Segment download failed after ${this.options.maxRetries + 1} attempt(s): ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    );
  }

  /** Bounded worker pool: `concurrency` segments in flight at any time. */
  private async downloadSegments(
    segments: HlsSegment[],
    keyBuffer: ArrayBuffer | null,
  ): Promise<ArrayBuffer[]> {
    this.report(`Downloading segments 0/${segments.length}…`, 25);
    const results: ArrayBuffer[] = new Array(segments.length) as ArrayBuffer[];
    let completedCount = 0;
    const queue = segments.map((segment, index) => ({ segment, index }));

    const worker = async (): Promise<void> => {
      while (!this.isCancelled) {
        const next = queue.shift();
        if (!next) return;
        results[next.index] = await this.downloadSegmentWithRetry(next.segment, keyBuffer);
        completedCount += 1;
        const percent = Math.floor(25 + (completedCount / segments.length) * 65);
        this.report(`Downloading segment ${completedCount}/${segments.length}`, percent);
      }
    };

    const workerCount = Math.min(Math.max(1, this.options.concurrency), segments.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    this.ensureNotCancelled();
    return results;
  }
}

/**
 * Fetch the selectable quality variants of an HLS master playlist.
 * Returns an empty list for plain media playlists. Used by the quality picker.
 */
export async function fetchHlsVariants(
  playlistUrl: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs: number = LIMITS.requestTimeoutMs,
): Promise<ReturnType<typeof parseMasterPlaylist>> {
  const response = await fetchFn(playlistUrl, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new HlsDownloadError(`Failed to load playlist: HTTP ${response.status}`);
  }
  const text = await response.text();
  if (!isMasterPlaylist(text)) return [];
  return parseMasterPlaylist(text, playlistUrl);
}
