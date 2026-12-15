import { normalizeTwitchIrcFrame, parseTwitchIrcLine, type EmoteSet } from '@myrqyry/chatbus';
import type {
  ChatEvent,
  ChatMessage as ChatbusMessage,
  Emote,
} from '@myrqyry/chatbus';
import type {
  AppSettings,
  ChatMessage,
  EmoteMap,
  ParsedMessageNode,
  SystemEvent,
  TwitchMessageTags,
} from '../types';
import { withLocalStickers } from './localStickers';
import { buildChatMessage } from './buildChatMessage';
import { applyBttvPrefixes, composeEmoteLayers, parseMessage } from './chatParser';
import { ffzEffectFlagsFromEmote } from './ffzModifiers';
import { sketchyNamePaint } from './sevenTVLoader';

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const stringValue = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

const numberValue = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const displayName = (event: ChatEvent): string =>
  event.user?.displayName ?? event.user?.username ?? 'Anonymous';

const nativeTwitchEmotes = (message: ChatbusMessage): Record<string, string[]> | null => {
  const ranges: Record<string, string[]> = {};
  let cursor = 0;

  for (const fragment of message.fragments) {
    const length = fragment.text.length;
    if (fragment.type === 'emote' && fragment.emote.provider === 'twitch' && length > 0) {
      const id = fragment.emote.id;
      (ranges[id] ??= []).push(`${String(cursor)}-${String(cursor + length - 1)}`);
    }
    cursor += length;
  }

  return Object.keys(ranges).length > 0 ? ranges : null;
};

export const chatbusMessageTags = (message: ChatbusMessage): TwitchMessageTags => {
  const roles = new Set(message.user.roles ?? []);
  const badges = Object.fromEntries(
    (message.user.badgeRefs ?? [])
      .filter((badge) => badge.provider === 'twitch')
      .map((badge) => [badge.id, badge.version ?? '1']),
  );

  return {
    id: message.id,
    'display-name': message.user.displayName ?? message.user.username,
    username: message.user.username,
    color: message.user.color,
    emotes: nativeTwitchEmotes(message),
    badges: Object.keys(badges).length > 0 ? badges : null,
    mod: roles.has('moderator') || roles.has('broadcaster'),
    subscriber: roles.has('subscriber') || roles.has('founder'),
    'user-id': message.user.id,
  };
};

const toSketchyEmoteEntry = (emote: Emote) => ({
  url: emote.url,
  isZeroWidth: emote.zeroWidth,
  ...(emote.provider === 'bttv' ? { provider: 'bttv' as const } : {}),
});

const messageEmotes = (message: ChatbusMessage, emotes: EmoteMap): EmoteMap => {
  const resolved = { ...emotes };
  const addResolved = (text: string, emote: Emote) => {
    if (emote.provider === 'twitch' || emote.modifier === 'hidden') return;
    const entry = toSketchyEmoteEntry(emote);
    if (text) resolved[text] = entry;
    if (emote.code) resolved[emote.code] = entry;
  };

  for (const fragment of message.fragments) {
    if (fragment.type !== 'emote') continue;
    addResolved(fragment.text, fragment.emote);
    for (const overlay of fragment.overlays) addResolved(overlay.code, overlay);
  }
  return resolved;
};

function parseChatbusFragments(message: ChatbusMessage, settings: AppSettings, emotes: EmoteMap): ParsedMessageNode[] {
  const parsed: ParsedMessageNode[] = [];
  const parseText = (text: string): void => {
    parsed.push(...parseMessage(
      text, null, emotes, settings.channel, settings.triggerRules,
      settings.autoHighlightUsers, settings.autoHighlightNumbers,
      settings.autoHighlightKeywords, settings.autoHighlightEmotes,
      settings.annotationStyle,
    ));
  };
  for (const fragment of message.fragments) {
    if (fragment.type === 'modifier') {
      // Chatbus uses a standalone modifier fragment when no prior base emote
      // was available. FFZ specifies that its art is visible in that case.
      parsed.push({
        type: 'emote', src: fragment.emote.url, alt: fragment.text,
        id: fragment.emote.id,
        annotation: settings.autoHighlightEmotes ? settings.annotationStyle : undefined,
      });
      continue;
    }
    if (fragment.type === 'emote') {
      parsed.push({
        type: 'emote',
        src: fragment.emote.url,
        alt: fragment.text,
        id: fragment.emote.id,
        ...(fragment.emote.provider === 'bttv' ? { provider: 'bttv' as const } : {}),
        annotation: fragment.emote.zeroWidth ? 'zero-width'
          : settings.autoHighlightEmotes ? settings.annotationStyle : undefined,
        ...(fragment.overlays.length ? {
          overlays: fragment.overlays
            .filter(overlay => overlay.modifier !== 'hidden')
            .map(overlay => ({ src: overlay.url, alt: overlay.code })),
        } : {}),
        ...(fragment.modifiers.length ? {
          modifiers: fragment.modifiers.map(modifier => modifier.code),
          ...(() => {
            const effects = fragment.modifiers.reduce(
              (flags, modifier) => flags | ffzEffectFlagsFromEmote(modifier), 0,
            );
            return effects ? { ffzEffects: effects } : {};
          })(),
        } : {}),
      });
      continue;
    }
    if (fragment.type === 'media') {
      // Only explicitly normalized provider media, never arbitrary links in chat.
      let safe = false;
      try {
        const url = new URL(fragment.url);
        safe = fragment.url.length <= 4096 && url.protocol === 'https:' && !url.username && !url.password;
      } catch { /* Preserve the literal fallback below. */ }
      if (safe) {
        parsed.push({ type: 'emote', src: fragment.url, alt: fragment.alt || fragment.text, id: fragment.id,
          annotation: settings.autoHighlightEmotes ? settings.annotationStyle : undefined });
      } else parseText(fragment.text);
      continue;
    }
    if (fragment.type === 'cheermote' && fragment.emote) {
      parsed.push({
        type: 'emote', src: fragment.emote.url, alt: fragment.text,
        id: fragment.emote.id,
        annotation: settings.autoHighlightEmotes ? settings.annotationStyle : undefined,
      });
      continue;
    }
    parseText(fragment.text);
  }
  return composeEmoteLayers(applyBttvPrefixes(parsed));
}

export const toSketchyChatMessage = (
  message: ChatbusMessage,
  settings: AppSettings,
  emotes: EmoteMap,
  nativeArtwork = false,
): ChatMessage => {
  const resolved = withLocalStickers(messageEmotes(message, emotes), settings.localStickers);
  const built = buildChatMessage(chatbusMessageTags(message), message.text, settings, resolved);
  const parsedContent = message.fragments.length
    ? parseChatbusFragments(message, settings, resolved)
    : built.parsedContent;
  const emoteCount = parsedContent.filter(node => node.type === 'emote').length;
  const isEmoteOnly = emoteCount > 0 && emoteCount <= 8
    && parsedContent.every(node => node.type === 'emote' || node.type === 'space');
  if (isEmoteOnly) {
    for (const node of parsedContent) {
      if (node.type === 'emote') node.annotation = 'circle';
    }
  }
  const paint = message.user.namePaint?.provider === '7tv' ? sketchyNamePaint(message.user.namePaint) : null;
  return {
    ...built,
    parsedContent,
    isEmoteOnly,
    timestamp: message.timestamp,
    platformUserId: message.user.id,
    platform: message.platform,
    ...(message.user.badgeRefs?.length ? { badgeRefs: message.user.badgeRefs.map(ref => ({ ...ref })) } : {}),
    ...(paint ? { sevenTVPaint: paint } : {}),
    ...(message.channelId ? { channelId: message.channelId } : {}),
    ...(message.channelName ? { channelName: message.channelName } : {}),
    ...(message.reply ? { reply: { ...message.reply } } : {}),
    ...(message.traits ? { traits: { ...message.traits } } : {}),
    ...(message.source ? { source: { ...message.source } } : {}),
    ...(message.user.badges?.some(badge => nativeArtwork || badge.provider !== 'twitch')
      ? { cosmeticBadges: message.user.badges.filter(badge => nativeArtwork || badge.provider !== 'twitch') }
      : {}),
  };
};

/** TMI owns the anonymous socket; normalize its original PRIVMSG via Chatbus.
 * No duplicated tag parser, provider fetch, or second connection. */
export function toSketchyAnonymousTwitchMessage(
  raw: string, channel: string, settings: AppSettings, emotes: EmoteMap, channelEmotes: EmoteSet,
  getPersonalEmotes?: (userId: string) => EmoteSet,
): ChatMessage | null {
  const frame = parseTwitchIrcLine(raw);
  if (!frame || frame.command !== 'PRIVMSG') return null;
  const personal = frame.tags['user-id'] ? getPersonalEmotes?.(frame.tags['user-id']) : undefined;
  const effectiveEmotes = personal && Object.keys(personal).length ? { ...channelEmotes, ...personal } : channelEmotes;
  const event = normalizeTwitchIrcFrame(frame, { channel, emotes: effectiveEmotes });
  if (!event?.message) return null;
  const message = toSketchyChatMessage(event.message, settings, emotes);
  if (message.traits?.messageType === 'action') message.parsedContent.unshift({ type: 'text', content: '* ' });
  return message;
}

const notificationData = (event: ChatEvent) => {
  const data = asRecord(event.data);
  if (data?.kind !== 'chat-notification') return null;
  const noticeType = stringValue(data.noticeType);
  const rawEvent = asRecord(data.event);
  return {
    noticeType,
    rawEvent,
    payload: noticeType && rawEvent ? asRecord(rawEvent[noticeType]) : null,
    systemMessage: stringValue(data.systemMessage),
  };
};

export const toSketchySystemEvent = (
  event: ChatEvent,
  id: string,
): SystemEvent | null => {
  const notification = notificationData(event);
  const user = displayName(event);

  if (event.type === 'subscription') {
    const resub = notification?.noticeType?.includes('resub') ?? false;
    const streakMonths = numberValue(notification?.payload?.streak_months)
      ?? numberValue(notification?.payload?.cumulative_months);
    return {
      id,
      type: resub ? 'resub' : 'sub',
      user,
      message: event.message?.text
        || notification?.systemMessage
        || (resub && streakMonths ? `Resubbed for ${String(streakMonths)} months!` : 'Subscribed!'),
      ...(streakMonths ? { count: streakMonths, streakMonths } : {}),
    };
  }

  if (event.type === 'gift-subscription') {
    const noticeType = notification?.noticeType ?? '';
    const count = numberValue(notification?.payload?.total) ?? 1;
    if (noticeType.includes('community_sub_gift')) {
      return {
        id,
        type: 'submysterygift',
        user,
        message: notification?.systemMessage || `Gifted ${String(count)} ${count === 1 ? 'sub' : 'subs'} to the community!`,
        count,
      };
    }

    // EventSub emits recipient-specific sub_gift children for community gifts.
    // The parent community_sub_gift already produced the summary alert above.
    if (stringValue(notification?.payload?.community_gift_id)) return null;

    const recipient = stringValue(notification?.payload?.recipient_user_name)
      ?? stringValue(notification?.payload?.recipient_user_login)
      ?? 'the community';
    return {
      id,
      type: 'subgift',
      user: recipient,
      message: notification?.systemMessage || `${user} gifted a sub to ${recipient}!`,
      recipient,
      gifter: user,
      count,
    };
  }

  if (event.type === 'cheer') {
    const data = asRecord(event.data);
    const bits = numberValue(data?.bits) ?? 0;
    return {
      id,
      type: 'bits',
      user,
      message: event.message?.text ?? `Cheered ${String(bits)} bits!`,
      count: bits,
    };
  }

  if (event.type === 'raid') {
    const raid = notification?.payload;
    const viewers = numberValue(raid?.viewer_count) ?? 0;
    const raider = stringValue(raid?.from_broadcaster_user_name)
      ?? stringValue(raid?.from_broadcaster_user_login)
      ?? user;
    return {
      id,
      type: 'raid',
      user: raider,
      message: notification?.systemMessage || `Raid: ${String(viewers)}`,
      count: viewers,
    };
  }

  if (event.type === 'reward-redemption') {
    const data = asRecord(event.data);
    const rewardName = stringValue(data?.rewardName) ?? stringValue(data?.title) ?? 'Channel reward';
    return {
      id,
      type: 'redeem',
      user,
      message: event.message?.text ?? `Redeemed: ${rewardName}`,
      rewardName,
    };
  }

  return null;
};

export type ChatbusMessageMutation =
  | { type: 'delete-message'; messageId: string }
  | { type: 'clear-user'; userId?: string; username?: string }
  | { type: 'clear-all' };

export const chatbusMessageMutation = (event: ChatEvent): ChatbusMessageMutation | null => {
  const data = asRecord(event.data);
  if (event.type === 'message-delete') {
    const messageId = stringValue(data?.messageId);
    return messageId ? { type: 'delete-message', messageId } : null;
  }

  if (event.type === 'user-timeout' || event.type === 'user-ban') {
    // Native Twitch channel.ban identifies the affected viewer in event.user.
    const userId = stringValue(data?.targetUserId) ?? stringValue(event.user?.id);
    const username = stringValue(data?.targetUsername) ?? stringValue(event.user?.username);
    return userId !== undefined || username !== undefined
      ? { type: 'clear-user', userId, username }
      : null;
  }

  if (event.type !== 'system') return null;
  if (data?.kind === 'chat-clear') return { type: 'clear-all' };
  if (data?.kind === 'chat-clear-user') {
    return {
      type: 'clear-user',
      userId: stringValue(data.targetUserId),
      username: stringValue(data.targetUsername),
    };
  }
  return null;
};
