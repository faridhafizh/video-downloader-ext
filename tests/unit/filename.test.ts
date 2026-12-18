import { describe, expect, it } from "vitest";
import type { DetectedVideo } from "../../src/shared/types";
import { buildDownloadFileName, sanitizeFileName } from "../../src/shared/utils/filename";

function makeVideo(overrides: Partial<DetectedVideo>): DetectedVideo {
  return {
    id: "https://example.com/movie.mp4",
    url: "https://example.com/movie.mp4",
    title: "My Movie",
    type: "MP4",
    fileName: "",
    detectedAt: 0,
    source: "network",
    ...overrides,
  };
}

describe("sanitizeFileName", () => {
  it("replaces invalid filename characters", () => {
    expect(sanitizeFileName('a/b:c*d?e"f<g>h|i')).toBe("a_b_c_d_e_f_g_h_i");
  });

  it("trims Windows-hostile trailing dots and spaces", () => {
    expect(sanitizeFileName("My Video...  ")).toBe("My Video");
  });

  it("collapses repeated whitespace", () => {
    expect(sanitizeFileName("a   b\tc")).toBe("a b c");
  });
});

describe("buildDownloadFileName", () => {
  it("uses the sanitized title with the type extension", () => {
    expect(buildDownloadFileName(makeVideo({ title: "Hello: World?" }), 0)).toBe(
      "Hello_ World_.mp4",
    );
  });

  it("saves HLS streams as .ts", () => {
    const video = makeVideo({
      type: "HLS",
      url: "https://cdn.example.com/index.m3u8",
      title: "HLS Movie",
    });
    expect(buildDownloadFileName(video, 0)).toBe("HLS Movie.ts");
  });

  it("falls back to the URL file name for generic titles", () => {
    const video = makeVideo({
      title: "Detected Video",
      url: "https://cdn.example.com/media/cool-clip.webm",
      type: "WEBM",
    });
    expect(buildDownloadFileName(video, 0)).toBe("cool-clip.webm");
  });

  it("falls back to video_N when nothing else is available", () => {
    const video = makeVideo({
      title: "Detected Video",
      url: "https://cdn.example.com/index.m3u8",
      type: "HLS",
    });
    expect(buildDownloadFileName(video, 2)).toBe("video_3.ts");
  });
});
