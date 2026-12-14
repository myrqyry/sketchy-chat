import {describe, expect, it} from 'vitest';
import {resolveMessageSpacing, resolveMessageArtworkPadding} from './messageSpacing';

describe('overlay message spacing', () => {
  it('preserves the existing defaults for vertical, horizontal and flow arrangements', () => {
    expect(resolveMessageSpacing('vertical', 16)).toBe(16);
    expect(resolveMessageSpacing('horizontal', 16)).toBe(24);
    expect(resolveMessageSpacing('flow', 16)).toBe(10);
  });
  it('tightens the invisible artwork gutter at low spacing without changing normal spacing', () => {
    for (const padding of [3.6,6,16,20,24]) {
      expect(resolveMessageArtworkPadding(padding,0)).toBe(2);
      expect(resolveMessageArtworkPadding(padding,8)).toBe((padding+2)/2);
      expect(resolveMessageArtworkPadding(padding,16)).toBe(padding);
      expect(resolveMessageArtworkPadding(padding,48)).toBe(padding);
      expect(resolveMessageArtworkPadding(padding,undefined)).toBe(padding);
    }
    expect(resolveMessageArtworkPadding(1,0)).toBe(1);
  });
  it('supports whole-pixel spacing across modes including zero', () => {
    for(const mode of ['vertical','horizontal','flow','bubble','comic','danmaku'] as const) {
      expect(resolveMessageSpacing(mode, 0)).toBe(0);
      expect(Number.isInteger(resolveMessageSpacing(mode, 17))).toBe(true);
      expect(resolveMessageSpacing(mode, 300)).toBeLessThanOrEqual(72);
      expect(resolveMessageSpacing(mode, -2)).toBe(0);
    }
  });
});
