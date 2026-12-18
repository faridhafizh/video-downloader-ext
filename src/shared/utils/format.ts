/** Format a byte count as `1.2 MB` (or `—` when unknown). */
export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"] as const;
  let value = bytes;
  let unitIndex = -1;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

/** Extract a display domain (`example.com`) from a URL, `www.` stripped. */
export function getDomainName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./u, "") || "Web Page";
  } catch {
    return "Web Page";
  }
}

/** Compact relative time: `just now`, `5m ago`, `2h ago`, else a short date. */
export function formatRelativeTime(timestamp: number): string {
  const elapsedMs = Date.now() - timestamp;
  if (elapsedMs < 60_000) return "just now";
  const minutes = Math.floor(elapsedMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Resolution label such as `1280×720`, or `—` when unknown. */
export function formatResolution(width: number | null, height: number | null): string {
  if (!width || !height) return "unknown";
  return `${width}×${height}`;
}
