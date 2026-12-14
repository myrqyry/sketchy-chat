import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import type { AppSettings } from '../types';
import { encodePortablePreset, decodePortablePreset, MAX_PRESET_BYTES } from './portablePreset';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSuoAAAAASUVORK5CYII=';
const source: AppSettings = {
  ...DEFAULT_SETTINGS, channel: 'private-channel', roughness: 3, themeColor: '#aa4422',
  localStickers: [{ code: ':ink:', url: png }],
  triggerRules: [{ id: '1', type: 'keyword', pattern: 'hello café', effect: 'bracket', brackets: ['left', 'right'], intensity: 5, color: 'rebeccapurple' }],
  premiumStyle: {
    borderMorph: { shapes: ['rectangle', 'ellipse'], interval: 2 },
    fill: { type: 'gradient', colors: ['#ff0000', '#ff9900'], speed: 2 },
    glow: { color: '#aabbcc', intensity: .4, pulse: true, pulseSpeed: 1 },
    particles: { shapes: ['star'], density: 4, speed: 1 },
    doodles: { style: 'stars', density: 2, animated: false },
    entry: { preset: 'stamp', duration: .3 },
  },
};

describe('portable preset file', () => {
  it('round trips the appearance, Unicode rules, premium controls and PNGs without changing connection', () => {
    const receiver = { ...DEFAULT_SETTINGS, platform: 'kick' as const, channel: 'receiver' };
    const json = encodePortablePreset(source);
    expect(json).not.toContain('private-channel');
    expect(decodePortablePreset(json, receiver)).toEqual({ ...source, platform: 'kick', channel: 'receiver' });
  });
  it('clears effects from the receiving style when the exported preset has none', () => {
    expect(decodePortablePreset(encodePortablePreset(DEFAULT_SETTINGS), source)).toEqual({ ...DEFAULT_SETTINGS, channel: source.channel });
  });
  it('rejects oversized, unknown-version and malformed files', () => {
    for (const input of ['{', ' '.repeat(MAX_PRESET_BYTES + 1), JSON.stringify({ format: 'sketchy-chat-preset', version: 2 })]) {
      expect(() => decodePortablePreset(input, DEFAULT_SETTINGS)).toThrow();
    }
  });
  it('rejects untrusted remote stickers, dangerous color values, and invalid effect parameters', () => {
    const mutate = (from: string, to: string) => encodePortablePreset(source).replace(from, to);
    expect(() => decodePortablePreset(mutate(png, 'https://example.test/evil.png'), DEFAULT_SETTINGS)).toThrow();
    expect(() => decodePortablePreset(mutate('rebeccapurple', 'url(https://example.test/paint)'), DEFAULT_SETTINGS)).toThrow();
    expect(() => decodePortablePreset(mutate('"interval": 2', '"interval": 0'), DEFAULT_SETTINGS)).toThrow();
  });
  it('rejects a style with injected keys or connection properties', () => {
    const json = encodePortablePreset(source).replace('"roughness": 3', '"accessToken": "secret", "roughness": 3');
    expect(() => decodePortablePreset(json, DEFAULT_SETTINGS)).toThrow();
  });
});
