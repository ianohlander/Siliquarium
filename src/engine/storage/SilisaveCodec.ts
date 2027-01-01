/**
 * Siliquarium Storage Subsystem
 * SilisaveCodec: Zero-DOM, zero-dependency gzip compression & decompression
 * codec for .silisave run archives using the standard Web CompressionStream API
 * (natively supported in modern browsers and Node 18+).
 * Automatically detects gzip magic bytes (0x1f 0x8b) on load for 100%
 * backward compatibility with uncompressed JSON .silisave files.
 */

import { IRunArchiveBundle, RunArchiveRecorder } from './RunArchiveRecorder.js';

const GZIP_MAGIC_0 = 0x1f;
const GZIP_MAGIC_1 = 0x8b;

export class SilisaveCodec {
  public static isGzip(bytes: Uint8Array): boolean {
    return bytes.length >= 2 && bytes[0] === GZIP_MAGIC_0 && bytes[1] === GZIP_MAGIC_1;
  }

  public static async encode(bundle: IRunArchiveBundle): Promise<Uint8Array> {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(bundle));
    if (typeof CompressionStream === 'undefined') {
      return jsonBytes;
    }
    return SilisaveCodec.pipeThroughStream(jsonBytes, new CompressionStream('gzip'));
  }

  public static async decodeBytes(bytes: Uint8Array): Promise<IRunArchiveBundle> {
    const rawBytes = SilisaveCodec.isGzip(bytes)
      ? await SilisaveCodec.decompressGzip(bytes)
      : bytes;
    const text = new TextDecoder().decode(rawBytes);
    return RunArchiveRecorder.parseArchiveJson(text);
  }

  private static async decompressGzip(bytes: Uint8Array): Promise<Uint8Array> {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Gzip .silisave requires DecompressionStream support.');
    }
    return SilisaveCodec.pipeThroughStream(bytes, new DecompressionStream('gzip'));
  }

  private static async pipeThroughStream(
    input: Uint8Array,
    transform: { readonly readable: ReadableStream<Uint8Array>; readonly writable: WritableStream<BufferSource> }
  ): Promise<Uint8Array> {
    const payload = new Uint8Array(input.byteLength);
    payload.set(input);
    const writer = transform.writable.getWriter();
    const writePromise = writer.write(payload).then(() => writer.close());
    const reader = transform.readable.getReader();
    const chunks = await SilisaveCodec.readAllChunks(reader);
    await writePromise;
    return SilisaveCodec.concatChunks(chunks);
  }

  private static async readAllChunks(
    reader: ReadableStreamDefaultReader<Uint8Array>
  ): Promise<Uint8Array[]> {
    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    return chunks;
  }

  private static concatChunks(chunks: readonly Uint8Array[]): Uint8Array {
    let total = 0;
    for (const c of chunks) total += c.byteLength;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }
}
