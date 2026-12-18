import { EXTENSION_BY_TYPE } from "../constants";
import type { DetectedVideo, VideoType } from "../types";
import { getFriendlyFileName } from "./video-classifier";

const MAX_FILE_NAME_LENGTH = 120;
// eslint-disable-next-line no-control-regex -- control chars are invalid in file names
const INVALID_FILE_NAME_CHARS = /[\\/*?:"<>|\u0000-\u001f]/g;

/**
 * Make an arbitrary title safe to use as a file name on Windows/macOS/Linux.
 * Invalid characters become `_`, whitespace is collapsed, and trailing dots
 * or spaces (rejected by Windows) are trimmed.
 */
export function sanitizeFileName(rawName: string): string {
  const sanitized = rawName
    .replace(/\s+/g, " ")
    .replace(INVALID_FILE_NAME_CHARS, "_")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/u, "")
    .trim()
    .slice(0, MAX_FILE_NAME_LENGTH)
    .trim();
  return sanitized;
}

/** Generic titles carry no information, so fall back to the URL file name. */
function isGenericTitle(title: string): boolean {
  return !title || title === "Detected Video";
}

/**
 * Build the download file name for a detected video, e.g. `My Video.mp4`.
 * HLS streams are saved as merged `.ts`, DASH manifests as `.mpd`.
 */
export function buildDownloadFileName(video: DetectedVideo, fallbackIndex: number): string {
  const extension = EXTENSION_BY_TYPE[video.type];
  const title = sanitizeFileName(video.title);
  if (title && !isGenericTitle(title)) {
    return `${title}.${extension}`;
  }
  const friendlyName = sanitizeFileName(getFriendlyFileName(video.url));
  if (friendlyName) {
    const withoutExtension = friendlyName.replace(/\.[^.]+$/u, "");
    return `${withoutExtension}.${extension}`;
  }
  return `video_${fallbackIndex + 1}.${extension}`;
}

/** Whether this stream type can be downloaded by the extension. */
export function isDownloadableType(type: VideoType): boolean {
  // DASH manifests need a demuxer/remuxer (e.g. ffmpeg); saving the .mpd
  // manifest alone would produce an unplayable file, so it stays disabled.
  return type !== "DASH";
}
