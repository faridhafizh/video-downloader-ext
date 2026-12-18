import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings } from "../../src/features/settings/settings";

describe("normalizeSettings", () => {
  it("returns defaults for missing or malformed input", () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings("junk")).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps numeric settings into their allowed ranges", () => {
    const normalized = normalizeSettings({ concurrency: 99, maxRetries: -2, historyLimit: 2 });
    expect(normalized.concurrency).toBe(10);
    expect(normalized.maxRetries).toBe(0);
    expect(normalized.historyLimit).toBe(10);
  });

  it("keeps valid values and booleans", () => {
    const normalized = normalizeSettings({
      concurrency: 3,
      showBadge: false,
      saveAsDialog: false,
      preferredQuality: "lowest",
    });
    expect(normalized.concurrency).toBe(3);
    expect(normalized.showBadge).toBe(false);
    expect(normalized.saveAsDialog).toBe(false);
    expect(normalized.preferredQuality).toBe("lowest");
  });

  it("rejects unknown quality preferences", () => {
    expect(normalizeSettings({ preferredQuality: "medium" }).preferredQuality).toBe("highest");
  });
});
