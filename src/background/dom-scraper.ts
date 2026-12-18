import type { ScrapedVideo } from "../shared/types";

/**
 * Scrape downloadable media URLs from the active page DOM.
 *
 * WHY self-contained: `chrome.scripting.executeScript` serializes this
 * function into the page context, so it cannot import shared modules.
 * Keep every helper inside this function body.
 */
export function scrapeVideosFromDOM(): { title: string; videos: ScrapedVideo[] } {
  const videos: ScrapedVideo[] = [];
  const seen = new Set<string>();
  const pageTitle = document.title;

  const addVideo = (url: string, title: string): void => {
    if (!url || url.startsWith("blob:") || url.startsWith("data:") || seen.has(url)) {
      return;
    }
    seen.add(url);
    videos.push({ url, title });
  };

  const looksLikeMedia = (url: string): boolean => {
    const path = url.toLowerCase().split("?")[0] ?? "";
    return (
      path.endsWith(".mp4") ||
      path.endsWith(".webm") ||
      path.endsWith(".ogg") ||
      path.endsWith(".ogv") ||
      path.endsWith(".m3u8") ||
      path.endsWith(".mpd")
    );
  };

  document.querySelectorAll("video").forEach((videoElement) => {
    const directSrc = videoElement.currentSrc || videoElement.src;
    if (directSrc) {
      addVideo(directSrc, pageTitle || "Video Tag");
    }
    videoElement.querySelectorAll("source").forEach((source) => {
      if (source.src) addVideo(source.src, pageTitle || "Video Source");
    });
  });

  document.querySelectorAll("a").forEach((anchor) => {
    if (anchor.href && looksLikeMedia(anchor.href)) {
      addVideo(anchor.href, anchor.textContent.trim().slice(0, 50) || pageTitle || "Video Link");
    }
  });

  return { title: pageTitle, videos };
}
