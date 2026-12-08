import { describe, expect, it } from 'vitest';
import { ffzEffectFlagsFromEmote } from './ffzModifiers';

describe('FFZ modifier data contract', () => {
  it('reads real hidden combined Hyper flags from the pinned Chatbus raw object', () => {
    expect(ffzEffectFlagsFromEmote({
      provider: 'ffz', raw: { modifier: true, modifier_flags: 12_289 },
    })).toBe(12_288);
  });

  it('prefers normalized future Chatbus flags over the legacy raw object', () => {
    expect(ffzEffectFlagsFromEmote({
      provider: 'ffz', modifierFlags: 2049, raw: { modifier_flags: 3 },
    } as Parameters<typeof ffzEffectFlagsFromEmote>[0])).toBe(2048);
  });

  it('rejects malformed values, foreign providers, and undocumented reserved flags', () => {
    for (const value of [-1, 1.2, Number.NaN, Number.POSITIVE_INFINITY, '12289', {}]) {
      expect(ffzEffectFlagsFromEmote({ provider: 'ffz', raw: { modifier_flags: value } })).toBe(0);
    }
    expect(ffzEffectFlagsFromEmote({
      provider: 'bttv', raw: { modifier_flags: 8193 },
    })).toBe(0);
    expect(ffzEffectFlagsFromEmote({
      provider: 'ffz', raw: { modifier_flags: 16 + 32 + 64 + 128 },
    })).toBe(0);
  });
});
