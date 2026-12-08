const MAX_RECORD_BYTES = 16 * 1024 * 1024;

/** Same cache filenames, self-identifying gzip; read legacy plain JSON too. */
export async function encodeCacheRecord(value: unknown): Promise<Uint8Array<ArrayBuffer>> {
  const plain = new Uint8Array(new TextEncoder().encode(JSON.stringify(value)));
  if (plain.length > MAX_RECORD_BYTES) throw new Error('Cache record exceeds storage budget');
  if (typeof CompressionStream === 'undefined' || plain.length < 1024) return plain;
  try {
    const compressed = new Uint8Array(await new Response(
      new Blob([plain]).stream().pipeThrough(new CompressionStream('gzip'))
    ).arrayBuffer());
    return compressed.length < plain.length ? compressed : plain;
  } catch {
    return plain;
  }
}

export async function decodeCacheRecord<T>(bytes: Uint8Array): Promise<T> {
  if (bytes.length > MAX_RECORD_BYTES) throw new Error('Cache record exceeds storage budget');
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  }
  const reader = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let total = 0;
  const decoder = new TextDecoder();
  const parts: string[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_RECORD_BYTES) {
        await reader.cancel();
        throw new Error('Decompressed cache record exceeds storage budget');
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    return JSON.parse(parts.join('')) as T;
  } finally {
    reader.releaseLock();
  }
}

export interface CacheFileInfo { name: string; bytes: number; modified: number }

/** Oldest writes first. Never evict unrelated files or the record just saved. */
export function selectCacheEvictions(entries: CacheFileInfo[], ceiling: number, target: number, keep?: string): string[] {
  let total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  if (total <= ceiling) return [];
  const victims: string[] = [];
  for (const entry of [...entries].sort((a, b) => a.modified - b.modified || a.name.localeCompare(b.name))) {
    if (total <= target) break;
    if (entry.name === keep) continue;
    victims.push(entry.name);
    total -= entry.bytes;
  }
  return victims;
}
