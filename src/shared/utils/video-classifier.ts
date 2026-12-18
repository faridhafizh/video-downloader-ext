import type { VideoType } from "../types";

const IGNORED_EXTENSIONS = [
  ".js",
  ".css",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
] as const;

/**
 * Whether a URL points at a static asset that is never a downloadable video.
 * Individual `.ts` segments are also ignored: the `.m3u8` playlist is the
 * downloadable unit, not its segments.
 */
export function isIgnoredAssetUrl(url: string): boolean {
  const path = getUrlPath(url);
  if (IGNORED_EXTENSIONS.some((ext) => path.endsWith(ext))) {
    return true;
  }
  return path.endsWith(".ts");
}

/**
 * Classify a URL as a video stream type, or `null` when it is not a
 * downloadable video URL. Pure function: no I/O, fully unit-testable.
 */
export function classifyVideoUrl(url: string): VideoType | null {
  if (isIgnoredAssetUrl(url)) {
    return null;
  }
  const haystack = `${getUrlPath(url)}${getUrlSearch(url)}`;
  if (haystack.includes(".m3u8")) return "HLS";
  if (haystack.includes(".mpd")) return "DASH";
  if (haystack.includes(".webm")) return "WEBM";
  if (haystack.includes(".ogg") || haystack.includes(".ogv")) return "OGG";
  if (haystack.includes(".mp4")) return "MP4";
  return null;
}

/** Human-friendly file name taken from the last URL path segment. */
export function getFriendlyFileName(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const lastSegment = pathname.substring(pathname.lastIndexOf("/") + 1);
    const decoded = decodeURIComponent(lastSegment).split("?")[0] ?? "";
    if (
      !decoded ||
      decoded === "index.m3u8" ||
      decoded === "manifest.mpd" ||
      decoded === "video.mp4"
    ) {
      return "";
    }
    return decoded;
  } catch {
    return "";
  }
}

function getUrlPath(url: string): string {
  try {
    return new URL(url).pathname.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function getUrlSearch(url: string): string {
  try {
    return new URL(url).search.toLowerCase();
  } catch {
    return "";
  }
}
