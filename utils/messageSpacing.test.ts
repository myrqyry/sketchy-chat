import {describe, expect, it} from 'vitest';
import {resolveMessageSpacing} from './messageSpacing';

describe('overlay message spacing', () => {
  it('preserves the existing defaults for vertical, horizontal and flow arrangements', () => {
    expect(resolveMessageSpacing('vertical', 16)).toBe(16);
    expect(resolveMessageSpacing('horizontal', 16)).toBe(24);
    expect(resolveMessageSpacing('flow', 16)).toBe(10);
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
