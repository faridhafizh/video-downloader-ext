import { getTabStorageKey } from "../../shared/constants";
import type { DetectedVideo, ScrapedVideo } from "../../shared/types";
import { classifyVideoUrl, getFriendlyFileName } from "../../shared/utils/video-classifier";
import { getLocalValue, removeLocalValue, setLocalValue } from "../../lib/chrome-storage";

/** Turn a raw scraped/network URL into a DetectedVideo, or null if not a video. */
export function createDetectedVideo(
  url: string,
  title: string,
  source: DetectedVideo["source"],
): DetectedVideo | null {
  const type = classifyVideoUrl(url);
  if (!type) return null;
  const fileName = getFriendlyFileName(url);
  return {
    id: url,
    url,
    title: title.trim() || fileName || "Detected Video",
    type,
    fileName,
    detectedAt: Date.now(),
    source,
  };
}

/**
 * Merge incoming videos into the existing list, de-duplicated by URL.
 * Existing entries keep their original detection time; titles from later
 * detections are ignored so the list stays stable while the user reads it.
 */
export function mergeDetectedVideos(
  existing: DetectedVideo[],
  incoming: DetectedVideo[],
): DetectedVideo[] {
  const seen = new Set(existing.map((video) => video.url));
  const merged = [...existing];
  for (const video of incoming) {
    if (!seen.has(video.url)) {
      seen.add(video.url);
      merged.push(video);
    }
  }
  return merged;
}

export function scrapedToDetected(
  scraped: ScrapedVideo[],
  source: DetectedVideo["source"],
): DetectedVideo[] {
  const detected: DetectedVideo[] = [];
  for (const item of scraped) {
    const video = createDetectedVideo(item.url, item.title, source);
    if (video) detected.push(video);
  }
  return detected;
}

export async function loadDetectedVideos(tabId: number): Promise<DetectedVideo[]> {
  const stored = await getLocalValue<unknown>(getTabStorageKey(tabId));
  return Array.isArray(stored) ? (stored as DetectedVideo[]) : [];
}

export async function saveDetectedVideos(tabId: number, videos: DetectedVideo[]): Promise<void> {
  await setLocalValue(getTabStorageKey(tabId), videos);
}

export async function clearDetectedVideos(tabId: number): Promise<void> {
  await removeLocalValue(getTabStorageKey(tabId));
}
