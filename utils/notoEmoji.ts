import notoNames from '@iconify-json/noto/chars.json';
import twemojiFallbackKeys from './notoEmojiFallbacks.json';

// This is the same Noto vector collection used by the standalone Roughifier.
// An offline Twemoji subset fills gaps (particularly flags and keycaps).
const notoCharacters = notoNames as Record<string, string>;
const twemojiFallbacks = new Set<string>(twemojiFallbackKeys);

const POSSIBLE_EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u;
const graphemeSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

export const emojiAssetKey = (emoji: string): string => Array.from(emoji, char => char.codePointAt(0)!.toString(16))
  .filter(hex => hex !== 'fe0f' && hex !== 'fe0e')
  .join('-');

export function emojiToNotoSvgUrl(emoji: string): string | null {
  if (!POSSIBLE_EMOJI.test(emoji)) return null;
  const key = emojiAssetKey(emoji);
  if (Object.hasOwn(notoCharacters, key)) return `${import.meta.env.BASE_URL}emoji/noto/${key}.svg`;
  if (twemojiFallbacks.has(key)) return `${import.meta.env.BASE_URL}emoji/twemoji/${key}.svg`;
  return null;
}

export type EmojiTextPart =
  | { type: 'text'; content: string }
  | { type: 'emoji'; content: string; src: string; id: string };

/** Split inline emoji *graphemes*, never code units. Leave URLs/emote codes to
 * the caller, and retain unsupported sequences as literal Unicode text. */
export function splitEmojiText(text: string): EmojiTextPart[] {
  if (!graphemeSegmenter || !POSSIBLE_EMOJI.test(text)) {
    return [{ type: 'text', content: text }];
  }
  const parts: EmojiTextPart[] = [];
  let pending = '';
  const flush = () => {
    if (pending) parts.push({ type: 'text', content: pending });
    pending = '';
  };
  for (const { segment } of graphemeSegmenter.segment(text)) {
    const src = emojiToNotoSvgUrl(segment);
    if (!src) {
      pending += segment;
      continue;
    }
    flush();
    parts.push({ type: 'emoji', content: segment, src, id: `emoji:${emojiAssetKey(segment)}` });
  }
  flush();
  return parts;
}
