import { describe, expect, it, vi } from 'vitest';
import { parseMessage } from './chatParser';
import { emojiToNotoSvgUrl } from './notoEmoji';

const parse = (text: string) => parseMessage(text, null, {}, 'channel', []);

describe('Unicode emoji on the emote rough rendering path', () => {
  it('resolves emoji assets under the Pages project base',()=>{
    vi.stubEnv('BASE_URL','/sketchy-chat/');
    try{expect(emojiToNotoSvgUrl('😀')).toBe('/sketchy-chat/emoji/noto/1f600.svg');}
    finally{vi.unstubAllEnvs();}
  });

  it('maps ordinary emoji to Noto SVG emote nodes without losing neighboring text', () => {
    expect(parse('hi😀there 😄')).toEqual([
      { type: 'text', content: 'hi', annotation: undefined },
      { type: 'emote', src: '/emoji/noto/1f600.svg', alt: '😀', id: 'emoji:1f600', isUnicodeEmoji: true },
      { type: 'text', content: 'there', annotation: undefined },
      { type: 'space', count: 1 },
      { type: 'emote', src: '/emoji/noto/1f604.svg', alt: '😄', id: 'emoji:1f604', isUnicodeEmoji: true },
    ]);
  });

  it('keeps VS16, skin-tone, joined emoji, and keycaps as single roughable assets', () => {
    for (const token of ['❤️', '👍🏽', '👩‍💻', '1️⃣', '☀️']) {
      const parsed = parse(token);
      expect(parsed).toHaveLength(1);
      expect(parsed[0]).toMatchObject({ type: 'emote', alt: token, isUnicodeEmoji: true });
      expect(emojiToNotoSvgUrl(token)).toMatch(/^\/emoji\/(noto|twemoji)\/[0-9a-f-]+\.svg$/);
    }
  });

  it('retains unsupported emoji, ordinary text, and full URLs as readable text/links', () => {
    expect(parse('🇺🇸')).toEqual([expect.objectContaining({
      type: 'emote', alt: '🇺🇸', src: '/emoji/twemoji/1f1fa-1f1f8.svg', isUnicodeEmoji: true,
    })]);
    expect(parse('plain')).toEqual([{ type: 'text', content: 'plain', annotation: undefined }]);
    const url='https://example.com/😀';
    expect(parse(url)).toEqual([expect.objectContaining({ type:'link',href:url,content:url })]);
  });

  it('does not swallow existing provider emotes or corrupt adjacent ZWJ characters', () => {
    const nodes = parseMessage('LUL 👨‍👩‍👧', null, {
      LUL: {url:'https://example.com/lul.png',provider:'bttv'},
    },'channel',[]);
    expect(nodes[0]).toMatchObject({type:'emote',alt:'LUL',src:'https://example.com/lul.png'});
    expect(nodes[2]).toMatchObject({type:'emote',alt:'👨‍👩‍👧'});
    expect(nodes[2].type === 'emote' ? nodes[2].alt : '').toBe('👨‍👩‍👧');
  });

  it('uses stable asset identities for repeated emoji and no HTML injection paths', () => {
    expect(emojiToNotoSvgUrl('😀')).toBe('/emoji/noto/1f600.svg');
    expect(emojiToNotoSvgUrl('❤️')).toBe('/emoji/noto/2764.svg');
    expect(emojiToNotoSvgUrl('x<script>')).toBeNull();
    expect(parse('😀😀').filter(x=>x.type==='emote')).toHaveLength(2);
  });
});
