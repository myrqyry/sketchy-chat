
import type { ParsedMessageNode, EmoteMap, TriggerRule, AnnotationEffect } from '../types';
import { FFZ_SUPPORTED_EFFECTS } from './ffzModifiers';
import { BTTV_PREFIX_FLAGS } from './bttvModifiers';
import { splitEmojiText, type EmojiTextPart } from './notoEmoji';

const HYPE_WORDS = new Set(['gg', 'hype', 'lul', 'pog', 'win', 'omg', 'wow', 'love', 'cool']);

const STRIKE_PREFIX = '\x01strike:';
const UNDERLINE_PREFIX = '\x01underline:';

// Third-party zero-width assignments layer over the previous emote, not beside
// it. FFZ hidden modifiers are behavior metadata and never visible artwork.
export function composeEmoteLayers(nodes: ParsedMessageNode[]): ParsedMessageNode[] {
  const composed: ParsedMessageNode[] = [];
  for (const node of nodes) {
    if (node.type !== 'emote' || (node.annotation !== 'zero-width' && node.modifier !== 'hidden')) {
      composed.push(node);
      continue;
    }

    const previous = composed.at(-1);
    const hasSeparator = previous?.type === 'space';
    const base = composed[composed.length - (hasSeparator ? 2 : 1)];
    if (base?.type === 'emote') {
      if (hasSeparator) composed.pop();
      if (node.modifier === 'hidden') {
        base.modifiers = [...(base.modifiers ?? []), node.alt];
        const flags = (node.ffzEffects ?? 0) & FFZ_SUPPORTED_EFFECTS;
        if (flags) base.ffzEffects = (base.ffzEffects ?? 0) | flags;
      } else {
        base.overlays = [...(base.overlays ?? []), { src: node.src, alt: node.alt }];
      }
    } else {
      // FFZ's documented behavior: a modifier without a directly preceding
      // emote is visible as its own normal emote, with no target effect.
      // A zero-width overlay without a base is likewise a visible emote.
      const { modifier: _modifier, ffzEffects: _effects, ...standalone } = node;
      composed.push({
        ...standalone,
        annotation: node.modifier === 'hidden' ? node.annotation : undefined,
      });
    }
  }
  return composed;
}

/** BTTV client syntax: w!/h!/v!/z! before a BTTV emote.
 * Only consume tokens directly before a provider-confirmed BTTV emote.
 * This runs after parsing so it also works across Chatbus text/emote fragments. */
export function applyBttvPrefixes(nodes: ParsedMessageNode[]): ParsedMessageNode[] {
  const result: ParsedMessageNode[] = [];
  for (const node of nodes) {
    if (node.type !== 'emote' || node.provider !== 'bttv') {
      result.push(node);
      continue;
    }
    let effects = 0;
    let zeroWidth = false;
    let sawPrefix = false;
    while (result.length >= 2) {
      const spacing = result[result.length - 1];
      const prefix = result[result.length - 2];
      if (spacing.type !== 'space' || (spacing.count ?? 0) < 1
        || prefix.type !== 'text' || !(prefix.content === 'z!' || prefix.content in BTTV_PREFIX_FLAGS)) break;
      result.pop();
      result.pop();
      sawPrefix = true;
      if (prefix.content === 'z!') zeroWidth = true;
      else effects |= BTTV_PREFIX_FLAGS[prefix.content];
    }
    if (zeroWidth && result.length > 1) {
      const trailing = result[result.length - 1];
      const prior = result[result.length - 2];
      if (trailing.type === 'space' && prior.type === 'emote') {
        result.pop();
        result[result.length - 1] = { ...prior, noGapAfter: true };
        result.push({
          ...node, noGapBefore: true,
          ...(effects ? { bttvEffects: (node.bttvEffects ?? 0) | effects } : {}),
        });
        continue;
      }
    }
    result.push(sawPrefix && effects ? {
      ...node, bttvEffects: (node.bttvEffects ?? 0) | effects,
    } : node);
  }
  return result;
}

export const parseMessage = (
  text: string, 
  twitchEmotes: { [id: string]: string[] } | null, 
  thirdPartyEmotes: EmoteMap,
  channelName: string,
  triggerRules: TriggerRule[],
  autoUsers = true,
  autoNumbers = true,
  autoKeywords = true,
  autoEmotes = true,
  baseEffect: AnnotationEffect = 'highlight'
): ParsedMessageNode[] => {
  
  // Twitch ranges use UTF-16 offsets, but Noto emoji segmentation happens on
  // the *buffered text* later. Never duplicate joined/skin-tone code units.
  const charMap: ({ type: 'twitch'; id: string } | null)[] = new Array<{ type: 'twitch'; id: string } | null>(text.length).fill(null);

  if (twitchEmotes) {
    Object.keys(twitchEmotes).forEach(id => {
      twitchEmotes[id].forEach(range => {
        const [start, end] = range.split('-').map(Number);
        for (let i = start; i <= end; i++) {
          charMap[i] = { type: 'twitch', id };
        }
      });
    });
  }

  const resultNodes: ParsedMessageNode[] = [];
  let buffer = "";

  const flushBuffer = () => {
    if (!buffer) return;

    // Pre-process multi-word strikethrough/underline before splitting
    let processed = buffer;
    processed = processed.replace(/~~([^~]+)~~/g, '\x01strike:$1\x01');
    processed = processed.replace(/__([^_]+)__/g, '\x01underline:$1\x01');

    // Use a regex to find all segments: either a special span, a sequence of spaces, or a word
    const rawSegments: string[] = processed.match(/\x01[a-z]+:[^\x01]+\x01|[^\s\x01]+|\s+/g) ?? [];
    const segments = rawSegments.flatMap<string | Extract<EmojiTextPart, { type: 'emoji' }>>(segment => {
      if (/^https?:\/\//i.test(segment)
        || segment.startsWith(STRIKE_PREFIX) || segment.startsWith(UNDERLINE_PREFIX)
        || Object.hasOwn(thirdPartyEmotes, segment)) return [segment];
      return splitEmojiText(segment).map(part => part.type === 'emoji' ? part : part.content);
    });

    segments.forEach(seg => {
      if (typeof seg !== 'string') {
        resultNodes.push({
          type: 'emote', src: seg.src, alt: seg.content,
          id: seg.id, isUnicodeEmoji: true,
        });
        return;
      }
      if (!seg) return;
      
      if (/^\s+$/.test(seg)) {
        resultNodes.push({ type: 'space', count: seg.length });
        return;
      }

      // Check sentinel tokens
      if (seg.startsWith(STRIKE_PREFIX)) {
        resultNodes.push({
          type: 'text',
          content: seg.slice(STRIKE_PREFIX.length, -1),
          annotation: 'strike-through'
        });
        return;
      }

      if (seg.startsWith(UNDERLINE_PREFIX)) {
        const content = seg.slice(UNDERLINE_PREFIX.length, -1);
        const customRule = triggerRules.find(r => 
          r.type === 'keyword' && content.toLowerCase().includes(r.pattern.toLowerCase())
        );
        resultNodes.push({
          type: 'custom-underline',
          content,
          color: customRule?.color || 'currentColor'
        });
        return;
      }

      // Normal word processing
      const part = seg;
      const isMention = part.toLowerCase().includes(channelName.toLowerCase()) || part.startsWith('@');
      const isNumber = /^\d+(\.\d+)?%?$/.test(part);
      const isUrl = /^https?:\/\/[^\s]+$/i.test(part);
      
      const cleanPart = part.toLowerCase().replace(/[^a-z]/gi, '');
      const isHype = HYPE_WORDS.has(cleanPart);

      // Check custom keyword rules
      const customRule = triggerRules.find(r => 
        r.type === 'keyword' && part.toLowerCase().includes(r.pattern.toLowerCase())
      );

      const emoteEntry = Object.hasOwn(thirdPartyEmotes, part) ? thirdPartyEmotes[part] : undefined;
      if (emoteEntry) {
        const emoteAnnotation = autoEmotes ? baseEffect : undefined;
        const isZeroWidth = emoteEntry.isZeroWidth ?? false;
        
        resultNodes.push({
          type: 'emote',
          src: emoteEntry.url,
          alt: part,
          annotation: isZeroWidth ? 'zero-width' : emoteAnnotation,
          id: part,
          ...(emoteEntry.isLocalSticker ? { isLocalSticker: true } : {}),
          ...(emoteEntry.provider === 'bttv' ? { provider: 'bttv' as const } : {}),
          ...(emoteEntry.modifier === 'hidden' ? {
            modifier: 'hidden' as const,
            ...(emoteEntry.modifierFlags ? { ffzEffects: emoteEntry.modifierFlags & FFZ_SUPPORTED_EFFECTS } : {}),
          } : {}),
        });
      } else {
        // Priority: Custom Rule > Mention > Number > Hype
        let annotationType = customRule?.effect;
        let color: string | undefined = undefined;

        if (!annotationType) {
          if (isUrl) annotationType = 'underline';
          else if (isMention && autoUsers) annotationType = baseEffect;
          else if (isNumber && autoNumbers) annotationType = 'underline'; 
          else if (isHype && autoKeywords) annotationType = 'circle';
        } else {
            color = customRule?.color;
        }
        
        if (isUrl) {
          resultNodes.push({
            type: 'link',
            content: part,
            href: part,
            annotation: annotationType || 'underline',
            showArrow: true,
            ...(customRule?.color ? { color: customRule.color } : {}),
          });
        } else if (annotationType === 'custom-underline') {
            resultNodes.push({
                type: 'custom-underline',
                content: part,
                color: color || 'currentColor'
            });
        } else {
          resultNodes.push({
              type: 'text',
              content: part,
              annotation: annotationType
          });
        }
      }
    });
    buffer = "";
  };

for (let i = 0; i < text.length; i++) {
    const mapData = charMap[i];
    if (mapData) {
      if (buffer) flushBuffer();
      if (i === 0 || charMap[i - 1]?.id !== mapData.id) {
        const url = `https://static-cdn.jtvnw.net/emoticons/v2/${mapData.id}/default/dark/3.0`;
        const emoteAnnotation = autoEmotes ? baseEffect : undefined;
        resultNodes.push({
          type: 'emote',
          src: url,
          alt: 'emote',
          id: mapData.id,
          annotation: emoteAnnotation
        });
      }
    } else {
      buffer += text[i];
    }
  }
  
  if (buffer) flushBuffer();
  return composeEmoteLayers(applyBttvPrefixes(resultNodes));
};
