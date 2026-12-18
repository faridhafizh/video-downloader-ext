import { describe, expect, it } from "vitest";
import {
  createDetectedVideo,
  mergeDetectedVideos,
} from "../../src/features/detection/detection-store";
import type { DetectedVideo } from "../../src/shared/types";

describe("createDetectedVideo", () => {
  it("builds a detected video from a media URL", () => {
    const video = createDetectedVideo("https://example.com/movie.mp4", "", "network");
    expect(video).toMatchObject({
      url: "https://example.com/movie.mp4",
      type: "MP4",
      title: "movie.mp4",
      source: "network",
    });
  });

  it("returns null for non-video URLs", () => {
    expect(createDetectedVideo("https://example.com/app.js", "", "network")).toBeNull();
    expect(createDetectedVideo("https://example.com/page", "", "dom")).toBeNull();
  });
});

describe("mergeDetectedVideos", () => {
  it("de-duplicates by URL and keeps existing order", () => {
    const existing = [createDetectedVideo("https://example.com/a.mp4", "A", "network")].filter(
      (video): video is DetectedVideo => video !== null,
    );
    const duplicate = createDetectedVideo("https://example.com/a.mp4", "A again", "dom");
    const fresh = createDetectedVideo("https://example.com/b.m3u8", "B", "network");
    const incoming = [duplicate, fresh].filter((video): video is DetectedVideo => video !== null);

    const merged = mergeDetectedVideos(existing, incoming);
    expect(merged.map((video) => video.title)).toEqual(["A", "B"]);
  });
});
