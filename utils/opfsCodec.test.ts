// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { encodeCacheRecord, decodeCacheRecord, selectCacheEvictions } from './opfsCodec';

describe('OPFS cache format', () => {
  it('losslessly compresses repetitive SVG animation data and reads old JSON', async () => {
    const frame = 'data:image/svg+xml;base64,' + Buffer.from('<path d="M0 0 L1 2"/>'.repeat(300)).toString('base64');
    const value = { dataUrl: frame, frames: [frame, frame], frameDurations: [100, 200] };
    const encoded = await encodeCacheRecord(value);
    expect(encoded.length).toBeLessThan(JSON.stringify(value).length / 4);
    expect(await decodeCacheRecord(encoded)).toEqual(value);
    expect(await decodeCacheRecord(new TextEncoder().encode(JSON.stringify(value)))).toEqual(value);
  });
  it('falls back to plain JSON when compression is unavailable', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    try {
      const value = { dataUrl: 'x'.repeat(2000) };
      const encoded = await encodeCacheRecord(value);
      expect(new TextDecoder().decode(encoded)).toBe(JSON.stringify(value));
      expect(await decodeCacheRecord(encoded)).toEqual(value);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('rejects corrupt gzip and JSON rather than returning an invalid record', async () => {
    await expect(decodeCacheRecord(new Uint8Array([31, 139, 0]))).rejects.toThrow();
    await expect(decodeCacheRecord(new TextEncoder().encode('not json'))).rejects.toThrow();
  });
  it('evicts oldest generated files to the low-water mark, preserving the new record', () => {
    expect(selectCacheEvictions([
      {name:'old.json', bytes:50, modified:1},
      {name:'recent.json', bytes:35, modified:2},
      {name:'new.json', bytes:30, modified:3},
    ], 100, 70, 'new.json')).toEqual(['old.json']);
  });
  it('does not evict anything when under the ceiling', () => {
    expect(selectCacheEvictions([{name:'a.json',bytes:80,modified:1}],100,70)).toEqual([]);
  });
});
