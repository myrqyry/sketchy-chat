import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHAT_FONTS, normalizeChatFont } from '../constants/chatFonts';

describe('chatFonts', () => {
  it('exports exactly 8 supported font entries', () => {
    expect(CHAT_FONTS).toHaveLength(8);
  });

  it('each entry has id and label properties', () => {
    for (const font of CHAT_FONTS) {
      expect(font).toHaveProperty('id');
      expect(font).toHaveProperty('label');
      expect(typeof font.id).toBe('string');
      expect(typeof font.label).toBe('string');
      expect(font.id.length).toBeGreaterThan(0);
    }
  });

  it('defaults to Mansalva', () => {
    expect(CHAT_FONTS[0].id).toBe('Mansalva');
  });

  it('includes all user-selected Google Fonts', () => {
    const ids = CHAT_FONTS.map(f => f.id);
    expect(ids).toContain('Mansalva');
    expect(ids).toContain('Indie Flower');
    expect(ids).toContain('Reenie Beanie');
    expect(ids).toContain('Annie Use Your Telescope');
    expect(ids).toContain('Fuzzy Bubbles');
    expect(ids).toContain('Just Me Again Down Here');
    expect(ids).toContain('Lacquer');
    expect(ids).toContain('Waiting for the Sunrise');
    expect(ids).not.toContain('Cabin Sketch');
    expect(ids).not.toContain('Patrick Hand');
  });
  it('does not request or render retired fonts in the shipped CSS or HTML', () => {
    const markup = readFileSync('index.html', 'utf8');
    const styles = readFileSync('src/styles.css', 'utf8');
    const patterns = [/Cabin(?:\+|\s)Sketch/i, /Patrick(?:\+|\s)Hand/i];
    for (const pattern of patterns) {
      expect(markup).not.toMatch(pattern);
      expect(styles).not.toMatch(pattern);
    }
  });

  it('normalizes obsolete fonts, but retains supported options and Random', () => {
    expect(normalizeChatFont('Patrick Hand')).toBe('Mansalva');
    expect(normalizeChatFont('Cabin Sketch')).toBe('Mansalva');
    expect(normalizeChatFont('Mansalva')).toBe('Mansalva');
    expect(normalizeChatFont('Fuzzy Bubbles')).toBe('Fuzzy Bubbles');
    expect(normalizeChatFont('random')).toBe('random');
    expect(normalizeChatFont('unknown-font')).toBe('Mansalva');
  });
});
