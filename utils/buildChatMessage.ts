import type { ChatMessage, AppSettings, EmoteMap, TwitchMessageTags } from '../types';
import { generateColor } from './colorCache';
import { withLocalStickers } from './localStickers';
import { parseMessage } from './chatParser';

export function buildChatMessage(
  tags: TwitchMessageTags,
  rawMessage: string,
  settings: AppSettings,
  emotes: EmoteMap,
  contentOverride?: string
): ChatMessage {
  const id = tags.id ?? Math.random().toString(36).slice(2);
  const username = tags['display-name'] || tags.username || 'Anonymous';
  const color = tags.color ?? generateColor(username);
  const content = contentOverride ?? rawMessage;

  const parsedContent = parseMessage(
    rawMessage,
    tags.emotes ?? null,
    withLocalStickers(emotes, settings.localStickers),
    settings.channel,
    settings.triggerRules,
    settings.autoHighlightUsers,
    settings.autoHighlightNumbers,
    settings.autoHighlightKeywords,
    settings.autoHighlightEmotes,
    settings.annotationStyle
  );

  const emoteTokenCount = parsedContent.filter(node => node.type === 'emote').length;
  const isEmoteOnly = parsedContent.every(node => node.type === 'emote' || node.type === 'space')
    && emoteTokenCount <= 8;

  if (isEmoteOnly) {
    for (const node of parsedContent) {
      if (node.type === 'emote') {
        node.annotation = 'circle';
      }
    }
  }

  return {
    id,
    username,
    color,
    content,
    message: rawMessage,
    parsedContent,
    badges: tags.badges ? Object.fromEntries(Object.entries(tags.badges).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : null,
    timestamp: Date.now(),
    platformUserId: tags['user-id'],
    // Keep the emote-only classification bounded for compact layout and annotations.
    isEmoteOnly: isEmoteOnly && emoteTokenCount <= 8,
    isMod: tags.mod === true || tags.badges?.broadcaster === '1',
    isSub: tags.subscriber === true,
  };
}
