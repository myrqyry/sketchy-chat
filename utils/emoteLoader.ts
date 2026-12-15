import {
  fetchChannelEmotesDetailed,
  isAbortError,
  type EmoteCandidate,
  type EmoteFetchResult,
  type EmoteSet,
} from '@myrqyry/chatbus';
import type { EmoteMap } from '../types';
import { ffzEffectFlagsFromEmote } from './ffzModifiers';

export interface SketchyEmoteLoadResult {
  emotes: EmoteMap;
  chatbusEmotes: EmoteSet;
  candidates: NonNullable<EmoteFetchResult['candidates']>;
  complete: boolean;
  fromCache: boolean;
}

const lastUsableEmotes = new Map<string, EmoteMap>();
const lastUsableChatbusEmotes = new Map<string, EmoteSet>();
const lastUsableCandidates = new Map<string, NonNullable<EmoteFetchResult['candidates']>>();

export const rememberEmoteSnapshot = (
  channel: string,
  chatbusEmotes: EmoteSet,
  candidates: EmoteCandidate[],
): void => {
  const normalizedChannel = channel.trim().toLowerCase();
  if (!normalizedChannel) return;
  const emotes = toSketchyEmoteMap(chatbusEmotes);
  lastUsableEmotes.set(normalizedChannel, emotes);
  lastUsableChatbusEmotes.set(normalizedChannel, chatbusEmotes);
  lastUsableCandidates.set(normalizedChannel, candidates);
};

export const toSketchyEmoteMap = (emotes: EmoteSet): EmoteMap => Object.fromEntries(
  Object.entries(emotes).map(([code, emote]) => [code, {
    url: emote.url,
    isZeroWidth: emote.zeroWidth,
    ...(emote.provider === 'bttv' ? { provider: 'bttv' as const } : {}),
    ...(emote.modifier === 'hidden' ? {
      modifier: 'hidden' as const,
      ...(ffzEffectFlagsFromEmote(emote) ? { modifierFlags: ffzEffectFlagsFromEmote(emote) } : {}),
    } : {}),
  }]),
);


export const replaceMetadataLessSevenTvChannelEmotes = (
  current: EmoteSet,
  previousChannelCodes: ReadonlySet<string>,
  nextCandidates: EmoteCandidate[],
): EmoteSet => {
  const merged: EmoteSet = {};
  for (const code of Object.keys(current)) {
    const emote = current[code];
    if (!(emote.provider === '7tv' && previousChannelCodes.has(code))) merged[code] = emote;
  }
  for (const candidate of nextCandidates) {
    const { scope: _scope, ...emote } = candidate;
    merged[candidate.code] = emote;
  }
  return merged;
};

export const loadEmotesDetailed = async (
  channel: string,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<SketchyEmoteLoadResult> => {
  const normalizedChannel = channel.trim().toLowerCase();
  let result = await fetchChannelEmotesDetailed(normalizedChannel, { signal, ...(bypassCache ? { bypassCache: true } : {}) });

  // Older Chatbus cache entries may predate retained candidate metadata.
  // Recover it once from the network so live 7TV updates can preserve scope/collision semantics.
  if (result.candidates === undefined && Object.keys(result.emotes).length > 0) {
    try {
      const recovered = await fetchChannelEmotesDetailed(normalizedChannel, { signal, bypassCache: true });
      // Candidate metadata is only safe to promote together with its matching complete
      // emote snapshot. A degraded recovery would otherwise replace a complete legacy cache
      // with a partial provider result on first load.
      if (recovered.complete && recovered.candidates !== undefined) result = recovered;
    } catch (error) {
      if (isAbortError(error)) throw error;
      // Keep the usable cached snapshot; the metadata-less live fallback below remains scope-safe.
    }
  }

  const emotes = toSketchyEmoteMap(result.emotes);
  const candidates = result.candidates ?? [];
  const previous = lastUsableEmotes.get(normalizedChannel);
  const previousChatbus = lastUsableChatbusEmotes.get(normalizedChannel);
  const previousCandidates = lastUsableCandidates.get(normalizedChannel);

  // Keep the last usable set during degraded refreshes instead of replacing it with a partial set.
  if (!result.complete && previous && previousChatbus && Object.keys(previous).length > 0) {
    return {
      emotes: previous,
      chatbusEmotes: previousChatbus,
      candidates: previousCandidates ?? [],
      complete: false,
      fromCache: result.fromCache,
    };
  }

  if (Object.keys(emotes).length > 0) {
    rememberEmoteSnapshot(normalizedChannel, result.emotes, candidates);
  }

  return {
    emotes,
    chatbusEmotes: result.emotes,
    candidates,
    complete: result.complete,
    fromCache: result.fromCache,
  };
};

export const loadEmotes = async (channel: string, signal?: AbortSignal): Promise<EmoteMap> =>
  (await loadEmotesDetailed(channel, signal)).emotes;
