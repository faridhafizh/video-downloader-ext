import { STORAGE_KEYS } from "../../shared/constants";
import type { DownloadRecord, DownloadStatus, DetectedVideo } from "../../shared/types";
import { getLocalValue, setLocalValue } from "../../lib/chrome-storage";

let recordSequence = 0;

/** Create a stable-enough unique id without depending on crypto availability. */
function createRecordId(): string {
  recordSequence += 1;
  return `${Date.now()}-${recordSequence}`;
}

/** Keep only the newest `limit` records. Pure helper, unit-tested directly. */
export function trimHistory(records: DownloadRecord[], limit: number): DownloadRecord[] {
  if (limit <= 0) return [];
  return records.slice(0, limit);
}

/** Prepend a record and trim to the limit. Pure helper, unit-tested directly. */
export function prependRecord(
  records: DownloadRecord[],
  record: DownloadRecord,
  limit: number,
): DownloadRecord[] {
  return trimHistory([record, ...records], limit);
}

export function createDownloadRecord(
  video: DetectedVideo,
  status: DownloadStatus,
  fileName: string,
  sizeBytes: number | null,
): DownloadRecord {
  return {
    id: createRecordId(),
    url: video.url,
    title: video.title,
    type: video.type,
    fileName,
    status,
    sizeBytes,
    completedAt: Date.now(),
  };
}

export async function loadHistory(): Promise<DownloadRecord[]> {
  const stored = await getLocalValue<unknown>(STORAGE_KEYS.history);
  return Array.isArray(stored) ? (stored as DownloadRecord[]) : [];
}

export async function saveHistory(records: DownloadRecord[]): Promise<void> {
  await setLocalValue(STORAGE_KEYS.history, records);
}

/** Append a finished download (in front) and persist the trimmed list. */
export async function appendHistoryRecord(
  record: DownloadRecord,
  limit: number,
): Promise<DownloadRecord[]> {
  const current = await loadHistory();
  const next = prependRecord(current, record, limit);
  await saveHistory(next);
  return next;
}

export async function clearHistory(): Promise<void> {
  await saveHistory([]);
}
