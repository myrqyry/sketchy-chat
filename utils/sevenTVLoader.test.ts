import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NamePaint } from '@myrqyry/chatbus';

const fetchPaint = vi.hoisted(() => vi.fn());
const clearPaint = vi.hoisted(() => vi.fn());

vi.mock('@myrqyry/chatbus', () => ({
  fetchSevenTvPaintV4Detailed: fetchPaint,
  clearSevenTvPaintV4Cache: clearPaint,
}));

import { clearSevenTVCache, getSevenTVPaint } from './sevenTVLoader';

const paint: NamePaint = {
  id: 'v4-paint', provider: '7tv',
  layers: [
    { kind: 'solid', color: 0xff112233, opacity: 1 },
    { kind: 'linear', angle: 45, repeating: true, opacity: 0.4,
      stops: [{ at: 0, color: 0x80ff0000 }, { at: 1.01, color: 0xff00ff00 }] },
    { kind: 'image', url: 'https://cdn.7tv.app/paint/example/1x.webp', opacity: 0.7 },
  ],
  shadows: [{ xOffset: 1, yOffset: 2, radius: 3, color: 0x80000000 }],
};

describe('Sketchy presentation from Chatbus v4 normalized paints', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps paint layers separate, ordered and independently opaque', async () => {
    fetchPaint.mockResolvedValue({ ok: true, value: paint });
    const result = await getSevenTVPaint('viewer-id');
    expect(fetchPaint).toHaveBeenCalledWith('viewer-id');
    expect(result?.layers).toMatchObject([
      { color: 'rgba(17, 34, 51, 1)', opacity: 1 },
      { backgroundImage: expect.stringContaining('repeating-linear-gradient(45deg'), opacity: 0.4 },
      { backgroundImage: 'url("https://cdn.7tv.app/paint/example/1x.webp")', opacity: 0.7 },
    ]);
    expect(result?.layers[1].backgroundImage).toContain('101%');
    expect(result?.filter).toContain('drop-shadow(');
    expect(JSON.stringify(result)).not.toContain(', inherit');
  });

  it('delegates invalidation to shared Chatbus and avoids caching network failures locally', async () => {
    fetchPaint.mockResolvedValueOnce({ ok: false, value: null, error: 'offline' })
      .mockResolvedValueOnce({ ok: true, value: paint });
    expect(await getSevenTVPaint('viewer-id')).toBeNull();
    expect((await getSevenTVPaint('viewer-id'))?.layers).toHaveLength(3);
    expect(fetchPaint).toHaveBeenCalledTimes(2);
    clearSevenTVCache();
    expect(clearPaint).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid remote images without replacing readable fallback text', async () => {
    fetchPaint.mockResolvedValue({ ok: true, value: {
      id: 'bad-url', provider: '7tv', layers: [
        { kind: 'image', url: 'javascript:alert(1)', opacity: 1 },
      ],
    } satisfies NamePaint });
    const result = await getSevenTVPaint('viewer-id');
    expect(result).toBeNull();
  });
});