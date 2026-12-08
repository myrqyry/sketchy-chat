import { describe, it, expect } from 'vitest';
import { parseMessage } from './chatParser';
import type { TriggerRule } from '../types';

const EMPTY_EMOTES = {};
const EMPTY_THIRD_PARTY = {};
const TEST_CHANNEL = 'testuser';
const NO_TRIGGERS: TriggerRule[] = [];

describe('chatParser', () => {
  describe('plain text parsing', () => {
    it('returns single text node for plain text', () => {
      const result = parseMessage('hello world', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({ type: 'text', content: 'hello', annotation: undefined });
      expect(result[1]).toEqual({ type: 'space', count: 1 });
      expect(result[2]).toEqual({ type: 'text', content: 'world', annotation: undefined });
    });

    it('preserves spaces correctly', () => {
      const result = parseMessage('hello   world  test', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);

      const spaces = result.filter(n => n.type === 'space');
      expect(spaces).toHaveLength(2);
      expect(spaces[0]).toEqual({ type: 'space', count: 3 });
      expect(spaces[1]).toEqual({ type: 'space', count: 2 });
    });
  });

  describe('7TV and FFZ modifier stacking in anonymous Twitch fallback', () => {
    it('stacks a third-party zero-width emote onto a native Twitch base', () => {
      const parsed = parseMessage('Kappa Hat', { '12345': ['0-4'] }, {
        Hat: { url: 'https://example.com/hat.webp', isZeroWidth: true },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed).toHaveLength(1);
      expect(parsed[0]).toMatchObject({
        type: 'emote', id: '12345',
        overlays: [{ alt: 'Hat', src: 'https://example.com/hat.webp' }],
      });
    });
    it('stacks zero-width images over one base without occupying another text slot', () => {
      const parsed = parseMessage('Base Hat Eyes hello', null, {
        Base: { url: 'https://example.com/base.webp' },
        Hat: { url: 'https://example.com/hat.webp', isZeroWidth: true },
        Eyes: { url: 'https://example.com/eyes.webp', isZeroWidth: true },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed).toEqual([
        { type: 'emote', src: 'https://example.com/base.webp', alt: 'Base', id: 'Base', annotation: 'highlight',
          overlays: [
            { src: 'https://example.com/hat.webp', alt: 'Hat' },
            { src: 'https://example.com/eyes.webp', alt: 'Eyes' },
          ] },
        { type: 'space', count: 1 },
        { type: 'text', content: 'hello', annotation: undefined },
      ]);
    });

    it('leaves orphan 7TV zero-width emotes visible, but never stacks across ordinary words', () => {
      const parsed = parseMessage('Hat hello Base nope Eyes', null, {
        Base: { url: 'https://example.com/base.webp' },
        Hat: { url: 'https://example.com/hat.webp', isZeroWidth: true },
        Eyes: { url: 'https://example.com/eyes.webp', isZeroWidth: true },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed.filter(node => node.type === 'emote')).toEqual([
        { type: 'emote', src: 'https://example.com/hat.webp', alt: 'Hat', id: 'Hat', annotation: undefined },
        { type: 'emote', src: 'https://example.com/base.webp', alt: 'Base', id: 'Base', annotation: 'highlight' },
        { type: 'emote', src: 'https://example.com/eyes.webp', alt: 'Eyes', id: 'Eyes', annotation: undefined },
      ]);
    });

    it('renders an orphan FFZ modifier as an ordinary emote when no target exists', () => {
      const parsed = parseMessage('Effect hello', null, {
        Effect: { url: 'https://example.com/effect.webp', modifier: 'hidden', modifierFlags: 12289 },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed).toEqual([
        { type: 'emote', src: 'https://example.com/effect.webp', alt: 'Effect',
          id: 'Effect', annotation: 'highlight' },
        { type: 'space', count: 1 },
        { type: 'text', content: 'hello', annotation: undefined },
      ]);
    });

    it('treats non-whitespace between base and modifier as a broken association', () => {
      const parsed = parseMessage('Base hello Effect', null, {
        Base: { url: 'https://example.com/base.webp' },
        Effect: { url: 'https://example.com/effect.webp', modifier: 'hidden', modifierFlags: 12289 },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed.filter(node => node.type === 'emote')).toEqual([
        { type: 'emote', src: 'https://example.com/base.webp', alt: 'Base', id: 'Base', annotation: 'highlight' },
        { type: 'emote', src: 'https://example.com/effect.webp', alt: 'Effect', id: 'Effect', annotation: 'highlight' },
      ]);
    });

    it('combines FFZ hidden effect flags for anonymous Twitch messages', () => {
      const parsed = parseMessage('Base ffzFlipX ffzRainbow', null, {
        Base: { url: 'https://example.com/base.webp' },
        ffzFlipX: { url: 'https://example.com/flip.png', modifier: 'hidden', modifierFlags: 3 },
        ffzRainbow: { url: 'https://example.com/rainbow.png', modifier: 'hidden', modifierFlags: 2049 },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed).toEqual([
        { type: 'emote', src: 'https://example.com/base.webp', alt: 'Base', id: 'Base',
          annotation: 'highlight', modifiers: ['ffzFlipX', 'ffzRainbow'], ffzEffects: 2050 },
      ]);
    });

    it('preserves hidden FFZ modifiers as metadata, never as visible emotes', () => {
      const parsed = parseMessage('Base Effect there', null, {
        Base: { url: 'https://example.com/base.webp' },
        Effect: { url: 'https://example.com/effect.webp', modifier: 'hidden' },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(parsed).toEqual([
        { type: 'emote', src: 'https://example.com/base.webp', alt: 'Base', id: 'Base', annotation: 'highlight',
          modifiers: ['Effect'] },
        { type: 'space', count: 1 },
        { type: 'text', content: 'there', annotation: undefined },
      ]);
    });
  });

  describe('BetterTTV prefix modifiers', () => {
    const bttv = { LUL: { url: 'https://example.com/lul.webp', provider: 'bttv' as const } };
    it('turns BTTV h!/v!/w! prefixes into flips and doubled layout width', () => {
      const nodes = parseMessage('hello w! h! v! LUL !', null, bttv, TEST_CHANNEL, NO_TRIGGERS);
      expect(nodes).toEqual([
        { type: 'text', content: 'hello', annotation: undefined },
        { type: 'space', count: 1 },
        { type: 'emote', src: bttv.LUL.url, alt: 'LUL', id: 'LUL', annotation: 'highlight',
          provider: 'bttv', bttvEffects: 14 },
        { type: 'space', count: 1 },
        { type: 'text', content: '!', annotation: undefined },
      ]);
    });

    it('uses z! to remove the gap between two distinct emotes rather than stacking them', () => {
      const nodes = parseMessage('LUL z! LUL', null, bttv, TEST_CHANNEL, NO_TRIGGERS);
      expect(nodes).toEqual([
        { type: 'emote', src: bttv.LUL.url, alt: 'LUL', id: 'LUL',
          annotation: 'highlight', provider: 'bttv', noGapAfter: true },
        { type: 'emote', src: bttv.LUL.url, alt: 'LUL', id: 'LUL',
          annotation: 'highlight', provider: 'bttv', noGapBefore: true },
      ]);
    });

    it('handles the five newer BTTV effect prefixes with an exact combined mask', () => {
      const nodes = parseMessage('c! l! r! p! s! LUL', null, bttv, TEST_CHANNEL, NO_TRIGGERS);
      expect(nodes).toEqual([
        { type: 'emote', src: bttv.LUL.url, alt: 'LUL', id: 'LUL', provider: 'bttv',
          annotation: 'highlight', bttvEffects: 4063232 },
      ]);
    });

    it('keeps prefix-like words visible when no following BTTV emote exists', () => {
      const nodes = parseMessage('h! hello w! Kappa', null, {
        Kappa: { url: 'https://example.com/twitch.webp' },
      }, TEST_CHANNEL, NO_TRIGGERS);
      expect(nodes.filter(n => n.type === 'text').map(n => n.content)).toEqual(['h!', 'hello', 'w!']);
      expect(nodes.filter(n => n.type === 'emote')).toHaveLength(1);
      expect(nodes.some(n => n.type === 'emote' && 'bttvEffects' in n)).toBe(false);
    });

    it('does not swallow prefix-like words adjacent to emotes without a separating space', () => {
      const nodes = parseMessage('w!LUL LUL', null, bttv, TEST_CHANNEL, NO_TRIGGERS);
      expect(nodes.filter(n => n.type === 'text').map(n => n.content)).toContain('w!LUL');
    });
  });

  describe('url detection', () => {
    it('identifies http urls as link type', () => {
      const result = parseMessage('check https://example.com', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      expect(result.some(n => n.type === 'link')).toBe(true);
    });

    it('applies underline annotation to urls', () => {
      const result = parseMessage('https://example.com', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      expect(result[0]).toHaveProperty('annotation', 'underline');
    });
  });

  describe('mention detection', () => {
    it('detects @ mentions', () => {
      const result = parseMessage('hello @testuser', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const mention = result.find(n => 'content' in n && n.content === '@testuser');
      expect(mention?.annotation).toBe('highlight');
    });

    it('detects channel name mentions', () => {
      const result = parseMessage('hello testuser', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const mention = result.find(n => 'content' in n && n.content === 'testuser');
      expect(mention?.annotation).toBe('highlight');
    });
  });

  describe('number detection', () => {
    it('detects plain numbers', () => {
      const result = parseMessage('count is 123', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const number = result.find(n => 'content' in n && n.content === '123');
      expect(number?.annotation).toBe('underline');
    });

    it('detects decimal numbers', () => {
      const result = parseMessage('value 123.45', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const number = result.find(n => 'content' in n && n.content === '123.45');
      expect(number?.annotation).toBe('underline');
    });

    it('detects percentage numbers', () => {
      const result = parseMessage('progress 99%', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const number = result.find(n => 'content' in n && n.content === '99%');
      expect(number?.annotation).toBe('underline');
    });
  });

  describe('hype word detection', () => {
    it('detects known hype words', () => {
      const result = parseMessage('that was pog', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS, false, false, true);
      
      const hype = result.find(n => 'content' in n && n.content === 'pog');
      expect(hype?.annotation).toBe('circle');
    });

    it('ignores hype words when disabled', () => {
      const result = parseMessage('that was pog', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS, false, false, false);
      
      const hype = result.find(n => 'content' in n && n.content === 'pog');
      expect(hype?.annotation).toBeUndefined();
    });
  });

  describe('strike through syntax', () => {
    it('parses ~~text~~ as strike-through annotation', () => {
      const result = parseMessage('this is ~~crossed out~~', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      const striked = result.find(n => n.annotation === 'strike-through');
      expect(striked).toBeDefined();
      expect(striked && 'content' in striked && striked.content).toBe('crossed out');
    });
  });

  describe('custom trigger rules', () => {
    it('applies custom rule effects with highest priority', () => {
      const customRules: TriggerRule[] = [{
        id: 'test-rule',
        type: 'keyword',
        pattern: 'special',
        effect: 'box',
      }];

      const result = parseMessage('this is special', EMPTY_EMOTES, EMPTY_THIRD_PARTY, TEST_CHANNEL, customRules);
      
      const matched = result.find(n => 'content' in n && n.content === 'special');
      expect(matched?.annotation).toBe('box');
    });
  });

  describe('twitch emote parsing', () => {
    it('correctly maps emote ranges from twitch tags', () => {
      const twitchEmotes = {
        '12345': ['0-2'],
      };

      const result = parseMessage('KEK', twitchEmotes, EMPTY_THIRD_PARTY, TEST_CHANNEL, NO_TRIGGERS);
      
      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('emote');
      expect('id' in result[0] && result[0].id).toBe('12345');
    });
  });
});
