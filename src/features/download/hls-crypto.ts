import type { HlsSegment } from "./hls-parser";

/**
 * HLS segments may be AES-128-CBC encrypted. When the playlist carries no
 * explicit IV, the spec derives it from the media sequence number.
 */
function buildInitializationVector(segment: HlsSegment): Uint8Array<ArrayBuffer> {
  if (segment.keyInfo?.iv) {
    return segment.keyInfo.iv as Uint8Array<ArrayBuffer>;
  }
  const iv = new Uint8Array(new ArrayBuffer(16));
  const sequence = segment.sequence;
  iv[12] = (sequence >> 24) & 0xff;
  iv[13] = (sequence >> 16) & 0xff;
  iv[14] = (sequence >> 8) & 0xff;
  iv[15] = sequence & 0xff;
  return iv;
}

/** Decrypt one segment buffer with the shared AES key. */
export async function decryptSegment(
  buffer: ArrayBuffer,
  keyBuffer: ArrayBuffer,
  segment: HlsSegment,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey("raw", keyBuffer, { name: "AES-CBC" }, false, [
    "decrypt",
  ]);
  return crypto.subtle.decrypt(
    { name: "AES-CBC", iv: buildInitializationVector(segment) },
    cryptoKey,
    buffer,
  );
}

/** Concatenate segment buffers in playlist order into a single buffer. */
export function concatArrayBuffers(buffers: ArrayBuffer[]): ArrayBuffer {
  let totalLength = 0;
  for (const buffer of buffers) {
    totalLength += buffer.byteLength;
  }
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const buffer of buffers) {
    result.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  return result.buffer;
}
