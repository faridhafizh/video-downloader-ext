import { describe, expect, it } from "vitest";
import {
  hexToBytes,
  parseMasterPlaylist,
  parseMediaPlaylist,
  pickVariant,
  resolveUrl,
} from "../../src/features/download/hls-parser";

const MASTER_PLAYLIST = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401f,mp4a.40.2"
low/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1280x720
mid/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=12000000,RESOLUTION=1920x1080
high/index.m3u8
`;

const MEDIA_PLAYLIST = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-MEDIA-SEQUENCE:42
#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x000102030405060708090a0b0c0d0e0f
#EXTINF:6.0,
seg42.ts
#EXTINF:6.0,
seg43.ts
#EXT-X-KEY:METHOD=NONE
#EXTINF:5.5,
seg44.ts
`;

describe("parseMasterPlaylist", () => {
  it("parses variants with bandwidth and resolution", () => {
    const variants = parseMasterPlaylist(MASTER_PLAYLIST, "https://cdn.example.com/master.m3u8");
    expect(variants).toHaveLength(3);
    expect(variants[0]).toMatchObject({
      url: "https://cdn.example.com/low/index.m3u8",
      bandwidth: 800000,
      width: 640,
      height: 360,
    });
    expect(variants[2]?.height).toBe(1080);
  });

  it("picks the highest or lowest variant by preference", () => {
    const variants = parseMasterPlaylist(MASTER_PLAYLIST, "https://cdn.example.com/master.m3u8");
    expect(pickVariant(variants, "highest")?.url).toContain("/high/");
    expect(pickVariant(variants, "lowest")?.url).toContain("/low/");
    expect(pickVariant([], "highest")).toBeNull();
  });
});

describe("parseMediaPlaylist", () => {
  it("parses ordered segments starting at the media sequence", () => {
    const { segments, mediaSequence } = parseMediaPlaylist(
      MEDIA_PLAYLIST,
      "https://cdn.example.com/list.m3u8",
    );
    expect(mediaSequence).toBe(42);
    expect(segments.map((segment) => segment.sequence)).toEqual([42, 43, 44]);
    expect(segments[0]?.url).toBe("https://cdn.example.com/seg42.ts");
  });

  it("attaches AES-128 key info and clears it on METHOD=NONE", () => {
    const { segments } = parseMediaPlaylist(MEDIA_PLAYLIST, "https://cdn.example.com/list.m3u8");
    expect(segments[0]?.keyInfo?.method).toBe("AES-128");
    expect(segments[0]?.keyInfo?.uri).toBe("https://cdn.example.com/key.bin");
    expect(segments[1]?.keyInfo?.method).toBe("AES-128");
    expect(segments[2]?.keyInfo).toBeNull();
  });
});

describe("resolveUrl and hexToBytes", () => {
  it("resolves relative entries against the playlist URL", () => {
    expect(resolveUrl("https://a.example.com/x/y.m3u8", "../z.ts")).toBe(
      "https://a.example.com/z.ts",
    );
  });

  it("converts hex strings to bytes", () => {
    expect(Array.from(hexToBytes("0aFF10"))).toEqual([10, 255, 16]);
  });
});
