import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { PREVIEW_MESSAGE, PREVIEW_BADGES } from './previewArtwork';

describe('offline chat preview artwork', () => {
  it('exercises static raster, animated raster and native vector paths using bundled artwork', () => {
    const emotes = PREVIEW_MESSAGE.parsedContent.filter(node => node.type === 'emote');
    expect(emotes.some(node => node.src.endsWith('.png'))).toBe(true);
    expect(emotes.some(node => node.src.endsWith('.gif'))).toBe(true);
    expect(emotes.some(node => node.src.endsWith('.svg') && node.isUnicodeEmoji)).toBe(true);
    for (const node of emotes) {
      expect(node.src.startsWith('/')).toBe(true);
      expect(node.isLocalSticker).not.toBe(true);
      // Noto assets are generated at dev/build time, not checked in.
      if (!node.isUnicodeEmoji) expect(existsSync('public' + node.src)).toBe(true);
    }
    expect(PREVIEW_MESSAGE.timestamp).toBe(0);
  });

  it('has an independent bundled badge map, without assigning a real provider role', () => {
    const entries = Object.entries(PREVIEW_MESSAGE.badges ?? {});
    expect(entries).toHaveLength(1);
    for (const [key, version] of entries) {
      expect(key).toBe('Sample badge');
      expect(existsSync('public' + PREVIEW_BADGES[key][version])).toBe(true);
    }
    expect(PREVIEW_MESSAGE.isMod).not.toBe(true);
  });
});
