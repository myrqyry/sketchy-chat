import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmoteCandidate, EmoteFetchResult, EmoteSet } from '@myrqyry/chatbus';

const fetchChannelEmotesDetailed = vi.hoisted(() => vi.fn());

vi.mock('@myrqyry/chatbus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@myrqyry/chatbus')>();
  return { ...actual, fetchChannelEmotesDetailed };
});

import {
  loadEmotesDetailed,
  rememberEmoteSnapshot,
  replaceMetadataLessSevenTvChannelEmotes,
  toSketchyEmoteMap,
} from './emoteLoader';

const candidate = (code: string, scope: EmoteCandidate['scope'], provider: EmoteCandidate['provider'] = '7tv'): EmoteCandidate => ({
  code,
  id: `${provider}-${code}`,
  url: `https://example.com/${code}.webp`,
  zeroWidth: false,
  provider,
  scope,
});

const emoteFromCandidate = (value: EmoteCandidate): EmoteSet[string] => {
  const { scope: _scope, ...emote } = value;
  return emote;
};

const result = (
  candidates: EmoteCandidate[] | undefined,
  complete: boolean,
  fromCache = false,
): EmoteFetchResult => ({
  emotes: Object.fromEntries((candidates ?? []).map((value) => [value.code, emoteFromCandidate(value)])),
  candidates,
  providers: [],
  complete,
  fromCache,
});

describe('emoteLoader Chatbus state continuity', () => {
  beforeEach(() => fetchChannelEmotesDetailed.mockReset());

  it('keeps Chatbus FFZ hidden modifier metadata in the anonymous Twitch parser map', () => {
    const emotes: EmoteSet = {
      MASK: {
        id: 'ffz-mask', code: 'MASK', provider: 'ffz', zeroWidth: false,
        modifier: 'hidden', url: 'https://example.com/mask.webp',
      },
      HAT: {
        id: '7tv-hat', code: 'HAT', provider: '7tv', zeroWidth: true,
        modifier: 'overlay', url: 'https://example.com/hat.webp',
      },
    };
    expect(toSketchyEmoteMap(emotes)).toEqual({
      MASK: { url: 'https://example.com/mask.webp', isZeroWidth: false, modifier: 'hidden' },
      HAT: { url: 'https://example.com/hat.webp', isZeroWidth: true },
    });
  });

  it('recovers candidate metadata when an older cached snapshot omitted it', async () => {
    const oldCache: EmoteFetchResult = {
      ...result(undefined, true, true),
      emotes: { GLOBAL7: candidate('GLOBAL7', 'global') },
    };
    const recovered = result([candidate('GLOBAL7', 'global')], true);
    fetchChannelEmotesDetailed.mockResolvedValueOnce(oldCache).mockResolvedValueOnce(recovered);

    const loaded = await loadEmotesDetailed('metadata-recovery');

    expect(fetchChannelEmotesDetailed).toHaveBeenNthCalledWith(2, 'metadata-recovery', {
      signal: undefined,
      bypassCache: true,
    });
    expect(loaded.candidates).toHaveLength(1);
    expect(loaded.candidates[0]?.scope).toBe('global');
  });

  it('keeps a complete legacy snapshot when metadata recovery is degraded', async () => {
    const oldGlobal = candidate('GLOBAL7', 'global');
    const oldChannel = candidate('CHANNEL7', 'channel');
    const oldCache: EmoteFetchResult = {
      ...result(undefined, true, true),
      emotes: {
        GLOBAL7: emoteFromCandidate(oldGlobal),
        CHANNEL7: emoteFromCandidate(oldChannel),
      },
    };
    const degradedRecovery = result([candidate('CHANNEL7', 'channel')], false);
    fetchChannelEmotesDetailed.mockResolvedValueOnce(oldCache).mockResolvedValueOnce(degradedRecovery);

    const loaded = await loadEmotesDetailed('degraded-metadata-recovery');

    expect(loaded.complete).toBe(true);
    expect(loaded.chatbusEmotes.GLOBAL7?.code).toBe('GLOBAL7');
    expect(loaded.chatbusEmotes.CHANNEL7?.code).toBe('CHANNEL7');
    expect(loaded.candidates).toEqual([]);
  });

  it('keeps live-updated state when a later network refresh is degraded', async () => {
    const channel = 'degraded-after-live';
    const initial = result([candidate('OLD', 'channel')], true);
    fetchChannelEmotesDetailed.mockResolvedValueOnce(initial);
    await loadEmotesDetailed(channel);

    const liveCandidates = [candidate('LIVE', 'channel')];
    const liveEmotes: EmoteSet = { LIVE: emoteFromCandidate(liveCandidates[0]) };
    rememberEmoteSnapshot(channel, liveEmotes, liveCandidates);

    fetchChannelEmotesDetailed.mockResolvedValueOnce(result([candidate('OLD', 'channel')], false));
    const loaded = await loadEmotesDetailed(channel);

    expect(loaded.complete).toBe(false);
    expect(loaded.chatbusEmotes.LIVE?.code).toBe('LIVE');
    expect(loaded.chatbusEmotes.OLD).toBeUndefined();
    expect(loaded.candidates.map((item) => item.code)).toEqual(['LIVE']);
  });

  it('preserves global 7TV emotes in the metadata-less live-update fallback', () => {
    const global = candidate('GLOBAL7', 'global');
    const oldChannel = candidate('OLDCHANNEL', 'channel');
    const bttv = candidate('BTTV', 'global', 'bttv');
    const current: EmoteSet = {
      GLOBAL7: emoteFromCandidate(global),
      OLDCHANNEL: emoteFromCandidate(oldChannel),
      BTTV: emoteFromCandidate(bttv),
    };

    const next = replaceMetadataLessSevenTvChannelEmotes(
      current,
      new Set(['OLDCHANNEL']),
      [candidate('NEWCHANNEL', 'channel')],
    );

    expect(next.GLOBAL7?.provider).toBe('7tv');
    expect(next.BTTV?.provider).toBe('bttv');
    expect(next.OLDCHANNEL).toBeUndefined();
    expect(next.NEWCHANNEL?.provider).toBe('7tv');
  });
});
