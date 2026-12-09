import type { BadgeMap, ChatMessage } from '../types';
import { emojiToNotoSvgUrl } from './notoEmoji';

const sparkle = '✨';
const sparkleUrl = emojiToNotoSvgUrl(sparkle);

export const PREVIEW_BADGES: BadgeMap = {
  'Sample badge': { '1': import.meta.env.BASE_URL+'preview/badge.png' },
};

/** Editor-only fixture; never enters the transport or message history. */
export const PREVIEW_MESSAGE: ChatMessage = {
  id: 'sketchy-preview-sample',
  username: 'SketchyDemo',
  color: '#d6b9f6',
  content: 'Hello from Sketchy Chat! ✨',
  message: 'Hello from Sketchy Chat! ✨',
  parsedContent: [
    { type: 'text', content: 'Hello from Sketchy Chat! ' },
    { type: 'emote', src: import.meta.env.BASE_URL+'preview/cat.png', alt: 'Sample cat emote' },
    { type: 'emote', src: import.meta.env.BASE_URL+'preview/star.gif', alt: 'Sample animated star' },
    ...(sparkleUrl
      ? [{ type: 'emote' as const, src: sparkleUrl, alt: sparkle, isUnicodeEmoji: true }]
      : [{ type: 'text' as const, content: sparkle }]),
  ],
  badges: { 'Sample badge': '1' },
  timestamp: 0,
};
