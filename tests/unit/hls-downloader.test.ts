// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  HlsDownloader,
  fetchHlsVariants,
  type HlsDownloaderOptions,
} from "../../src/features/download/hls-downloader";
import type { HlsProgress } from "../../src/features/download/hls-downloader";
import { concatArrayBuffers, decryptSegment } from "../../src/features/download/hls-crypto";
import type { HlsSegment } from "../../src/features/download/hls-parser";

const MEDIA_PLAYLIST = `#EXTM3U
#EXT-X-VERSION:3
#EXTINF:6.0,
seg1.ts
#EXTINF:6.0,
seg2.ts
`;

const MASTER_PLAYLIST = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=640x360
low.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=9000000,RESOLUTION=1920x1080
high.m3u8
`;

function textResponse(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(body),
    arrayBuffer: () => Promise.resolve(new TextEncoder().encode(body).buffer),
  } as unknown as Response;
}

function segmentResponse(body: string, status = 200): Response {
  return textResponse(body, status);
}

/** Extract the URL string from a fetch input without unsafe stringification. */
function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function makeFetch(routes: Record<string, string>): typeof fetch {
  return (input: RequestInfo | URL) => {
    const body = routes[getRequestUrl(input)];
    return Promise.resolve(body === undefined ? textResponse("missing", 404) : textResponse(body));
  };
}

function makeDownloader(overrides: Partial<HlsDownloaderOptions>): {
  downloader: HlsDownloader;
  saved: { blob: Blob; fileName: string }[];
  progress: HlsProgress[];
} {
  const saved: { blob: Blob; fileName: string }[] = [];
  const progress: HlsProgress[] = [];
  const downloader = new HlsDownloader({
    url: "https://cdn.example.com/list.m3u8",
    fileName: "movie.ts",
    concurrency: 2,
    maxRetries: 0,
    preferredQuality: "highest",
    onProgress: (entry) => {
      progress.push(entry);
    },
    saveFile: (blob, fileName) => {
      saved.push({ blob, fileName });
      return Promise.resolve();
    },
    delayFn: () => Promise.resolve(),
    ...overrides,
  });
  return { downloader, saved, progress };
}

describe("HlsDownloader", () => {
  it("downloads and merges a media playlist", async () => {
    const fetchFn = makeFetch({
      "https://cdn.example.com/list.m3u8": MEDIA_PLAYLIST,
      "https://cdn.example.com/seg1.ts": "AA",
      "https://cdn.example.com/seg2.ts": "BB",
    });
    const { downloader, saved, progress } = makeDownloader({ fetchFn });

    const sizeBytes = await downloader.start();

    expect(sizeBytes).toBe(4);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.fileName).toBe("movie.ts");
    const savedText = new TextDecoder().decode(await saved[0]?.blob.arrayBuffer());
    expect(savedText).toBe("AABB");
    expect(progress[progress.length - 1]).toMatchObject({ percent: 100 });
  });

  it("resolves a master playlist to the preferred quality", async () => {
    const fetchFn = makeFetch({
      "https://cdn.example.com/master.m3u8": MASTER_PLAYLIST,
      "https://cdn.example.com/low.m3u8": MEDIA_PLAYLIST,
      "https://cdn.example.com/high.m3u8": MEDIA_PLAYLIST,
      "https://cdn.example.com/seg1.ts": "AA",
      "https://cdn.example.com/seg2.ts": "BB",
    });
    const { downloader, saved } = makeDownloader({
      url: "https://cdn.example.com/master.m3u8",
      preferredQuality: "lowest",
      fetchFn,
    });

    await downloader.start();
    expect(saved).toHaveLength(1);
  });

  it("retries a failed segment before giving up", async () => {
    let seg1Attempts = 0;
    const fetchFn = (input: RequestInfo | URL): Promise<Response> => {
      const url = getRequestUrl(input);
      if (url.endsWith("list.m3u8")) return Promise.resolve(textResponse(MEDIA_PLAYLIST));
      if (url.endsWith("seg1.ts")) {
        seg1Attempts += 1;
        return Promise.resolve(
          seg1Attempts === 1 ? segmentResponse("err", 500) : segmentResponse("AA"),
        );
      }
      return Promise.resolve(segmentResponse("BB"));
    };
    const { downloader, saved } = makeDownloader({ fetchFn, maxRetries: 1 });

    await downloader.start();
    expect(seg1Attempts).toBe(2);
    expect(saved).toHaveLength(1);
  });

  it("rejects when a segment keeps failing", async () => {
    const fetchFn = (input: RequestInfo | URL): Promise<Response> => {
      const url = getRequestUrl(input);
      if (url.endsWith("list.m3u8")) return Promise.resolve(textResponse(MEDIA_PLAYLIST));
      return Promise.resolve(segmentResponse("err", 500));
    };
    const { downloader, saved } = makeDownloader({ fetchFn });

    await expect(downloader.start()).rejects.toThrow(/Segment download failed/);
    expect(saved).toHaveLength(0);
  });

  it("stops cleanly when cancelled", async () => {
    const fetchFn = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("AbortError"));
        });
      });
    const { downloader, saved } = makeDownloader({ fetchFn });

    const running = downloader.start();
    downloader.cancel();
    await expect(running).resolves.toBe(0);
    expect(saved).toHaveLength(0);
  });
});

function bufferResponse(buffer: ArrayBuffer, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(new TextDecoder().decode(buffer)),
    arrayBuffer: () => Promise.resolve(buffer),
  } as unknown as Response;
}

describe("AES-128 decryption", () => {
  const keyBytes = new Uint8Array(Array.from({ length: 16 }, (_, i) => i));
  const ivBytes = new Uint8Array(Array.from({ length: 16 }, (_, i) => 0x10 + i));
  const plaintext = "HELLO-AES-SEGMENT!";

  async function encryptSegment(): Promise<ArrayBuffer> {
    const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-CBC" }, false, [
      "encrypt",
    ]);
    return crypto.subtle.encrypt(
      { name: "AES-CBC", iv: ivBytes },
      cryptoKey,
      new TextEncoder().encode(plaintext),
    );
  }

  it("decryptSegment round-trips an encrypted segment", async () => {
    const encrypted = await encryptSegment();
    const segment: HlsSegment = {
      url: "https://cdn.example.com/enc1.ts",
      sequence: 0,
      keyInfo: { method: "AES-128", uri: "https://cdn.example.com/key.bin", iv: ivBytes },
    };
    const decrypted = await decryptSegment(encrypted, keyBytes.buffer, segment);
    expect(new TextDecoder().decode(decrypted)).toBe(plaintext);
  });

  it("concatArrayBuffers joins buffers in order", () => {
    const full = concatArrayBuffers([
      new TextEncoder().encode("AB").buffer,
      new TextEncoder().encode("CD").buffer,
    ]);
    expect(new TextDecoder().decode(full)).toBe("ABCD");
  });

  it("downloads and decrypts an encrypted HLS stream end to end", async () => {
    const encrypted = await encryptSegment();
    const playlist = `#EXTM3U
#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x101112131415161718191a1b1c1d1e1f
#EXTINF:6.0,
enc1.ts
`;
    const fetchFn = (input: RequestInfo | URL): Promise<Response> => {
      const url = getRequestUrl(input);
      if (url.endsWith("list.m3u8")) return Promise.resolve(textResponse(playlist));
      if (url.endsWith("key.bin")) return Promise.resolve(bufferResponse(keyBytes.buffer));
      return Promise.resolve(bufferResponse(encrypted));
    };
    const { downloader, saved } = makeDownloader({ fetchFn });

    await downloader.start();
    const savedText = new TextDecoder().decode(await saved[0]?.blob.arrayBuffer());
    expect(savedText).toBe(plaintext);
  });

  it("rejects unsupported encryption methods", async () => {
    const playlist = `#EXTM3U
#EXT-X-KEY:METHOD=SAMPLE-AES,URI="key.bin"
#EXTINF:6.0,
enc1.ts
`;
    const fetchFn = makeFetch({ "https://cdn.example.com/list.m3u8": playlist });
    const { downloader } = makeDownloader({ fetchFn });
    await expect(downloader.start()).rejects.toThrow(/Unsupported encryption/);
  });
});

describe("fetchHlsVariants", () => {
  it("returns variants for a master playlist", async () => {
    const fetchFn = makeFetch({
      "https://cdn.example.com/master.m3u8": MASTER_PLAYLIST,
    });
    const variants = await fetchHlsVariants("https://cdn.example.com/master.m3u8", fetchFn);
    expect(variants).toHaveLength(2);
  });

  it("returns an empty list for a media playlist", async () => {
    const fetchFn = makeFetch({
      "https://cdn.example.com/list.m3u8": MEDIA_PLAYLIST,
    });
    const variants = await fetchHlsVariants("https://cdn.example.com/list.m3u8", fetchFn);
    expect(variants).toEqual([]);
  });

  it("surfaces HTTP errors", async () => {
    const fetchFn = vi.fn(() =>
      Promise.resolve(textResponse("nope", 404)),
    ) as unknown as typeof fetch;
    await expect(fetchHlsVariants("https://cdn.example.com/missing.m3u8", fetchFn)).rejects.toThrow(
      /404/,
    );
  });
});
