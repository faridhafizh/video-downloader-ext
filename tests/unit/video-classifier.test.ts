import { describe, expect, it } from "vitest";
import {
  classifyVideoUrl,
  getFriendlyFileName,
  isIgnoredAssetUrl,
} from "../../src/shared/utils/video-classifier";

describe("classifyVideoUrl", () => {
  it("classifies an HLS playlist URL", () => {
    expect(classifyVideoUrl("https://cdn.example.com/movie/index.m3u8")).toBe("HLS");
  });

  it("classifies media URLs hidden in the query string", () => {
    expect(classifyVideoUrl("https://example.com/play?file=video.mp4")).toBe("MP4");
    expect(classifyVideoUrl("https://example.com/manifest.mpd?token=1")).toBe("DASH");
  });

  it("classifies WebM and OGG URLs", () => {
    expect(classifyVideoUrl("https://example.com/clip.webm")).toBe("WEBM");
    expect(classifyVideoUrl("https://example.com/clip.ogg")).toBe("OGG");
  });

  it("returns null for non-video pages", () => {
    expect(classifyVideoUrl("https://example.com/articles/hello")).toBeNull();
  });

  it("returns null for malformed URLs without throwing", () => {
    expect(classifyVideoUrl("::not a url::")).toBeNull();
    expect(isIgnoredAssetUrl("::not a url::")).toBe(false);
  });

  it("returns null for scripts, styles, and images", () => {
    expect(classifyVideoUrl("https://example.com/app.js")).toBeNull();
    expect(classifyVideoUrl("https://example.com/site.css")).toBeNull();
    expect(classifyVideoUrl("https://example.com/poster.png")).toBeNull();
  });

  it("ignores individual HLS .ts segments", () => {
    expect(isIgnoredAssetUrl("https://cdn.example.com/seg42.ts")).toBe(true);
    expect(classifyVideoUrl("https://cdn.example.com/seg42.ts")).toBeNull();
  });
});

describe("getFriendlyFileName", () => {
  it("extracts the last path segment", () => {
    expect(getFriendlyFileName("https://example.com/a/b/my%20video.mp4?x=1")).toBe("my video.mp4");
  });

  it("returns empty for generic playlist names", () => {
    expect(getFriendlyFileName("https://example.com/index.m3u8")).toBe("");
    expect(getFriendlyFileName("https://example.com/")).toBe("");
  });

  it("returns empty for invalid URLs", () => {
    expect(getFriendlyFileName("not a url")).toBe("");
  });
});
