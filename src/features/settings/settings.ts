import { LIMITS, STORAGE_KEYS } from "../../shared/constants";
import type { ExtensionSettings, PreferredQuality } from "../../shared/types";
import { getLocalValue, setLocalValue } from "../../lib/chrome-storage";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  concurrency: LIMITS.defaultConcurrency,
  maxRetries: LIMITS.defaultRetries,
  autoClearOnNavigate: true,
  showBadge: true,
  saveAsDialog: true,
  historyLimit: LIMITS.defaultHistoryLimit,
  preferredQuality: "highest",
};

function clampInteger(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" ? value : fallback;
}

/**
 * Validate and normalize untrusted persisted settings.
 * Unknown or out-of-range values fall back to defaults instead of breaking
 * the popup, because storage may contain data written by an older version.
 */
export function normalizeSettings(input: unknown): ExtensionSettings {
  if (!input || typeof input !== "object") {
    return { ...DEFAULT_SETTINGS };
  }
  const raw = input as Record<string, unknown>;
  const preferredQuality: PreferredQuality =
    raw.preferredQuality === "lowest" ? "lowest" : "highest";
  return {
    concurrency: clampInteger(
      asNumber(raw.concurrency, DEFAULT_SETTINGS.concurrency),
      LIMITS.minConcurrency,
      LIMITS.maxConcurrency,
      DEFAULT_SETTINGS.concurrency,
    ),
    maxRetries: clampInteger(
      asNumber(raw.maxRetries, DEFAULT_SETTINGS.maxRetries),
      0,
      LIMITS.maxRetries,
      DEFAULT_SETTINGS.maxRetries,
    ),
    autoClearOnNavigate: asBoolean(raw.autoClearOnNavigate, DEFAULT_SETTINGS.autoClearOnNavigate),
    showBadge: asBoolean(raw.showBadge, DEFAULT_SETTINGS.showBadge),
    saveAsDialog: asBoolean(raw.saveAsDialog, DEFAULT_SETTINGS.saveAsDialog),
    historyLimit: clampInteger(
      asNumber(raw.historyLimit, DEFAULT_SETTINGS.historyLimit),
      LIMITS.minHistoryLimit,
      LIMITS.maxHistoryLimit,
      DEFAULT_SETTINGS.historyLimit,
    ),
    preferredQuality,
  };
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const stored = await getLocalValue<unknown>(STORAGE_KEYS.settings);
  return normalizeSettings(stored);
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await setLocalValue(STORAGE_KEYS.settings, normalizeSettings(settings));
}
