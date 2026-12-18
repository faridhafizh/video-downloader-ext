import { describe, expect, it } from "vitest";
import { prependRecord, trimHistory } from "../../src/features/history/history-store";
import type { DownloadRecord } from "../../src/shared/types";

function makeRecord(id: string): DownloadRecord {
  return {
    id,
    url: `https://example.com/${id}.mp4`,
    title: `Video ${id}`,
    type: "MP4",
    fileName: `${id}.mp4`,
    status: "completed",
    sizeBytes: 100,
    completedAt: 0,
  };
}

describe("trimHistory", () => {
  it("keeps only the newest entries up to the limit", () => {
    const records = [makeRecord("a"), makeRecord("b"), makeRecord("c")];
    expect(trimHistory(records, 2).map((record) => record.id)).toEqual(["a", "b"]);
  });

  it("returns an empty list for a zero limit", () => {
    expect(trimHistory([makeRecord("a")], 0)).toEqual([]);
  });
});

describe("prependRecord", () => {
  it("puts the newest record first and trims the tail", () => {
    const records = [makeRecord("a"), makeRecord("b")];
    const next = prependRecord(records, makeRecord("c"), 2);
    expect(next.map((record) => record.id)).toEqual(["c", "a"]);
  });
});
