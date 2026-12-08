import { describe, expect, it } from 'vitest';
import { buildCloudMessagePath, buildRoundedMessagePath } from './messageShapeGeometry';

describe('messageShapeGeometry', () => {
  it('keeps rounded geometry deterministic for a given seed', () => {
    const a = buildRoundedMessagePath(4, 4, 300, 180, 42);
    const b = buildRoundedMessagePath(4, 4, 300, 180, 42);
    expect(a).toBe(b);
  });

  it('gives rounded cards subtle seed-driven silhouette variation', () => {
    const a = buildRoundedMessagePath(4, 4, 300, 180, 42);
    const b = buildRoundedMessagePath(4, 4, 300, 180, 43);
    expect(a).not.toBe(b);
  });

  it('keeps a deterministic closed scalloped cloud across repeated draws', () => {
    const path = buildCloudMessagePath(4, 4, 300, 180);
    expect(path).toBe(buildCloudMessagePath(4, 4, 300, 180));
    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith(' Z')).toBe(true);
    expect((path.match(/ Q /g) ?? []).length).toBeGreaterThanOrEqual(8);
  });

  it('keeps cloud anchors and control points within the requested bounds', () => {
    const x = 4;
    const y = 4;
    const w = 300;
    const h = 180;
    const path = buildCloudMessagePath(x, y, w, h);
    const values = Array.from(path.matchAll(/-?\d+(?:\.\d+)?/g), (match) => Number(match[0]));

    for (let i = 0; i < values.length; i += 2) {
      expect(values[i]).toBeGreaterThanOrEqual(x);
      expect(values[i]).toBeLessThanOrEqual(x + w);
      expect(values[i + 1]).toBeGreaterThanOrEqual(y);
      expect(values[i + 1]).toBeLessThanOrEqual(y + h);
    }
  });
});
