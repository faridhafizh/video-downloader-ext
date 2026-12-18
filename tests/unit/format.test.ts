import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatRelativeTime,
  getDomainName,
  formatResolution,
} from "../../src/shared/utils/format";

describe("formatBytes", () => {
  it("formats bytes and megabytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("shows a dash for unknown sizes", () => {
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(-1)).toBe("—");
  });
});

describe("getDomainName", () => {
  it("strips the www. prefix", () => {
    expect(getDomainName("https://www.example.com/watch?v=1")).toBe("example.com");
  });

  it("falls back gracefully for invalid URLs", () => {
    expect(getDomainName("not a url")).toBe("Web Page");
  });
});

describe("formatRelativeTime", () => {
  it("labels recent timestamps", () => {
    expect(formatRelativeTime(Date.now() - 5_000)).toBe("just now");
    expect(formatRelativeTime(Date.now() - 5 * 60_000)).toBe("5m ago");
    expect(formatRelativeTime(Date.now() - 3 * 3_600_000)).toBe("3h ago");
  });

  it("falls back to a short date for old timestamps", () => {
    const result = formatRelativeTime(Date.now() - 3 * 86_400_000);
    expect(result).not.toContain("ago");
    expect(result.length).toBeGreaterThan(0);
  });
});

describe("formatResolution", () => {
  it("formats known resolutions and unknowns", () => {
    expect(formatResolution(1280, 720)).toBe("1280×720");
    expect(formatResolution(null, 720)).toBe("unknown");
  });
});
