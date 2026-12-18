/** Pure HLS playlist parsing. No I/O: callers fetch text, this module parses it. */

export interface HlsVariant {
  url: string;
  bandwidth: number;
  width: number | null;
  height: number | null;
  codecs: string | null;
}

export interface HlsKeyInfo {
  method: string;
  uri: string | null;
  iv: Uint8Array | null;
}

export interface HlsSegment {
  url: string;
  sequence: number;
  keyInfo: HlsKeyInfo | null;
}

export interface ParsedMediaPlaylist {
  segments: HlsSegment[];
  mediaSequence: number;
}

/** Resolve a possibly-relative playlist entry against the playlist URL. */
export function resolveUrl(baseUrl: string, relative: string): string {
  return new URL(relative, baseUrl).href;
}

export function isMasterPlaylist(playlistText: string): boolean {
  return playlistText.includes("#EXT-X-STREAM-INF");
}

function parseAttributeList(line: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const matchAll = line.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/gi);
  for (const match of matchAll) {
    const [, key, rawValue] = match;
    if (key && rawValue !== undefined) {
      attributes.set(key.toUpperCase(), rawValue.replace(/^"|"$/gu, ""));
    }
  }
  return attributes;
}

function parseResolution(value: string | undefined): {
  width: number | null;
  height: number | null;
} {
  if (!value) return { width: null, height: null };
  const [widthRaw, heightRaw] = value.split("x");
  const width = Number.parseInt(widthRaw ?? "", 10);
  const height = Number.parseInt(heightRaw ?? "", 10);
  return {
    width: Number.isFinite(width) ? width : null,
    height: Number.isFinite(height) ? height : null,
  };
}

/** Parse a master playlist into selectable quality variants (unsorted). */
export function parseMasterPlaylist(playlistText: string, baseUrl: string): HlsVariant[] {
  const variants: HlsVariant[] = [];
  const lines = playlistText.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? "";
    if (!line.startsWith("#EXT-X-STREAM-INF")) continue;
    const attributes = parseAttributeList(line);
    const variantUrlLine = findNextUriLine(lines, index);
    if (!variantUrlLine) continue;
    const { width, height } = parseResolution(attributes.get("RESOLUTION"));
    variants.push({
      url: resolveUrl(baseUrl, variantUrlLine),
      bandwidth: Number.parseInt(attributes.get("BANDWIDTH") ?? "0", 10) || 0,
      width,
      height,
      codecs: attributes.get("CODECS") ?? null,
    });
  }
  return variants;
}

/** Sort copy highest-bandwidth first for "Auto (highest)" selection. */
export function sortVariantsByBandwidth(variants: HlsVariant[]): HlsVariant[] {
  return [...variants].sort((a, b) => b.bandwidth - a.bandwidth);
}

/** Pick the variant matching the user's preferred quality. */
export function pickVariant(
  variants: HlsVariant[],
  preference: "highest" | "lowest",
): HlsVariant | null {
  if (variants.length === 0) return null;
  const sorted = sortVariantsByBandwidth(variants);
  return preference === "lowest" ? (sorted[sorted.length - 1] ?? null) : (sorted[0] ?? null);
}

function findNextUriLine(lines: string[], fromIndex: number): string | null {
  for (let index = fromIndex + 1; index < lines.length; index += 1) {
    const candidate = lines[index]?.trim() ?? "";
    if (candidate && !candidate.startsWith("#")) return candidate;
  }
  return null;
}

function parseKeyLine(line: string, baseUrl: string): HlsKeyInfo | null {
  const attributes = parseAttributeList(line);
  const method = attributes.get("METHOD") ?? "";
  if (!method || method === "NONE") return null;
  const uri = attributes.get("URI");
  const ivHex = attributes.get("IV")?.replace(/^0x/iu, "");
  return {
    method,
    uri: uri ? resolveUrl(baseUrl, uri) : null,
    iv: ivHex ? hexToBytes(ivHex) : null,
  };
}

/** Convert a hex string (`0aFF`) to bytes. Invalid pairs become 0. */
export function hexToBytes(hex: string): Uint8Array {
  const bytes: number[] = [];
  for (let index = 0; index < hex.length; index += 2) {
    bytes.push(Number.parseInt(hex.slice(index, index + 2), 16) || 0);
  }
  return new Uint8Array(bytes);
}

/** Parse a media playlist into ordered segments with their encryption keys. */
export function parseMediaPlaylist(playlistText: string, baseUrl: string): ParsedMediaPlaylist {
  const lines = playlistText.split("\n");
  let mediaSequence = 0;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
      mediaSequence = Number.parseInt(line.split(":")[1] ?? "0", 10) || 0;
      break;
    }
  }

  const segments: HlsSegment[] = [];
  let currentKeyInfo: HlsKeyInfo | null = null;
  let currentSequence = mediaSequence;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? "";
    if (line.startsWith("#EXT-X-KEY:")) {
      currentKeyInfo = parseKeyLine(line, baseUrl);
      continue;
    }
    if (!line.startsWith("#EXTINF:")) continue;
    const segmentLine = findNextUriLine(lines, index);
    if (!segmentLine) continue;
    segments.push({
      url: resolveUrl(baseUrl, segmentLine),
      sequence: currentSequence,
      keyInfo: currentKeyInfo ? { ...currentKeyInfo } : null,
    });
    currentSequence += 1;
  }

  return { segments, mediaSequence };
}
