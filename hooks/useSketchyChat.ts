import {useLargeEmoteCommand} from './useLargeEmoteCommand';
import { useState, useRef, useCallback, useEffect, type SetStateAction } from 'react';
import {
  connectSevenTvLive,
  connectTwitchChat,
  connectYouTubeChat,
  mergeCandidates,
  mergeBadges,
  replaceSevenTvChannelCandidates,
  resolveTwitchUserId,
  type ChatConnectionState,
  type ChatEvent,
  type ChatPlatform,
  type EmoteCandidate,
  type EmoteSet,
  type SevenTvLiveConnection,
} from '@myrqyry/chatbus';
import {connectChatbusRelay} from '@myrqyry/chatbus/relay';
import tmi from 'tmi.js';
import { AppSettings, ChatMessage, EmoteMap, BadgeMap, SystemEvent, type DeleteAnimationStyle } from '../types';
import {
  loadEmotesDetailed,
  rememberEmoteSnapshot,
  replaceMetadataLessSevenTvChannelEmotes,
  toSketchyEmoteMap,
} from '../utils/emoteLoader';
import { loadBadges } from '../utils/badgeLoader';
import { buildChatMessage } from '../utils/buildChatMessage';
import { seededRandom } from '../utils/seededRandom';
import { chatbusMessageMutation, toSketchyChatMessage, toSketchySystemEvent, toSketchyAnonymousTwitchMessage } from '../utils/chatbusAdapter';
import { getSevenTVPaint, clearSevenTVCache } from '../utils/sevenTVLoader';
import {createPaintAdmissionQueue} from '../utils/paintAdmission';
import { clearViewerBadgeCache, getViewerBadges } from '../utils/viewerBadges';
import { useSettingsStore } from '../stores/settingsStore';
import { sourceTarget } from '../utils/chatSource';
import {discoverChatterino,connectNativeFeed,nativeDiscoveryAllowed,nativePreference} from '../utils/chatterinoSource';
import { getYouTubeLocalAccessToken } from '../utils/localOAuth';
import {getLocalChatbusRelayStatus} from '../utils/chatbusRelay';
import {createBrowserChatSource} from '@myrqyry/chatbus/browser';
import { animateMessageDeletion, appendMessageWithRetirement, removeMatchingMessages, trimMessagesWithRetirement, type MessageLifecycle } from './messageLifecycle';

const createLogger = (scope: string) => ({
  debug: (message: string, ...args: unknown[]) => { console.debug(`[${scope}] ${message}`, ...args); },
  info: (message: string, ...args: unknown[]) => { console.info(`[${scope}] ${message}`, ...args); },
  warn: (message: string, ...args: unknown[]) => { console.warn(`[${scope}] ${message}`, ...args); },
  error: (message: string, ...args: unknown[]) => { console.error(`[${scope}] ${message}`, ...args); },
});

const log = createLogger('useSketchyChat');

export const useSketchyChat = (settings: AppSettings) => {
  const alertSeqRef = useRef(0);
  const nextAlertId = useCallback(() => `alert-${String(++alertSeqRef.current)}`, []);
  const sessionGenRef = useRef(0);
  const paintAdmissionRef = useRef(createPaintAdmissionQueue());
  const [connected, setConnected] = useState(false);
  const {largeEmote,acceptLargeEmote,clearLargeEmote,cancelPendingLargeEmotes,removeLargeEmoteWhere,markLargeEmoteReady}=useLargeEmoteCommand();
  const [messageState, setMessageState] = useState<MessageLifecycle<ChatMessage>>({
    active: [], retiring: [],
  });
  const messages = messageState.active;
  const retiringMessages = messageState.retiring;
  // Keep existing paint/badge patch semantics for ACTIVE messages. All removal
  // and capacity transitions below operate on both collections explicitly.
  const setMessages = useCallback((update: SetStateAction<ChatMessage[]>) => {
    setMessageState(previous => ({
      ...previous,
      active: typeof update === 'function' ? update(previous.active) : update,
    }));
  }, []);
  const removeMessagesWhere = useCallback((matches: (message: ChatMessage) => boolean) => {
    paintAdmissionRef.current.cancelWhere(matches);
    setMessageState(previous => removeMatchingMessages(previous, matches));
    removeLargeEmoteWhere(matches);
  }, [removeLargeEmoteWhere]);
  // Viewport cleanup removes only active entries. Retiring ones keep their
  // existing deletion/exit animations until their own callback finishes.
  const cullOffscreenMessages = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const toRemove = new Set(ids);
    setMessageState(previous => {
      const active = previous.active.filter(message => !toRemove.has(message.id));
      return active.length === previous.active.length ? previous : { ...previous, active };
    });
  }, []);
  const clearAllMessages = useCallback(() => {
    paintAdmissionRef.current.clear();
    setMessageState({ active: [], retiring: [] });
    clearLargeEmote();
  }, [clearLargeEmote]);
  const deleteSingleMessage = useCallback((id: string) => {
    paintAdmissionRef.current.cancelWhere(message=>message.id===id);
    removeLargeEmoteWhere(message=>message.id===id);
    const selection = settingsRef.current.deleteAnimation ?? 'mix';
    if (!settingsRef.current.animateScribble || selection === 'none' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      removeMessagesWhere(message => message.id === id);
      return;
    }
    // Mix is stable by ID, rather than random changing across rerenders.
    const style: DeleteAnimationStyle = selection === 'scribble' || selection === 'crumple'
      ? selection : seededRandom(id + ':moderation-delete') < .5 ? 'scribble' : 'crumple';
    setMessageState(previous => animateMessageDeletion(
      previous, id, settingsRef.current.maxMessages,
      message => ({ ...message, deletionStyle: style }),
    ));
  }, [removeMessagesWhere,removeLargeEmoteWhere]);

  const [alert, setAlert] = useState<SystemEvent | null>(null);
  const [badges, setBadges] = useState<BadgeMap>({});
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'connected' | 'error' | 'disconnected'>('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [latency, setLatency] = useState<number>(0);
  const [activeChannel, setActiveChannel] = useState<string | null>(null);

  const clientRef = useRef<tmi.Client | null>(null);
  const chatbusConnectionRef = useRef<{close:()=>void} | null>(null);
  const sevenTvLiveRef = useRef<SevenTvLiveConnection | null>(null);
  const settingsRef = useRef(settings);
  const alertTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emotesRef = useRef<EmoteMap>({});
  const chatbusEmotesRef = useRef<EmoteSet>({});
  const emoteCandidatesRef = useRef<EmoteCandidate[]>([]);
  const sevenTvChannelCodesRef = useRef<Set<string>>(new Set());
  const badgesRef = useRef<BadgeMap>({});
  const connectingRef = useRef(false);
  const isMountedRef = useRef(true);
  const assetLoadControllerRef = useRef<AbortController | null>(null);
  const emoteRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Badge enrichment is independent of initial paint admission.
  const pendingBadgesRef = useRef<Map<string, ChatMessage['cosmeticBadges']>>(new Map());
  const flushPaintsRafRef = useRef<number | null>(null);

  // Bulk gift sub batching (EmoteWall pattern: 2 second collection window)
  const giftBatchRef = useRef<{
    count: number;
    users: Set<string>;
    timer: ReturnType<typeof setTimeout> | null;
    capturedGen?: number;
  }>({ count: 0, users: new Set(), timer: null });

  // Trim messages when maxMessages changes
  const maxMessagesRef = useRef(settings.maxMessages);
  useEffect(() => {
    if (settings.maxMessages !== maxMessagesRef.current) {
      maxMessagesRef.current = settings.maxMessages;
      setMessageState(previous => trimMessagesWithRetirement(previous, settings.maxMessages));
    }
  }, [settings.maxMessages]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      paintAdmissionRef.current.clear();
      assetLoadControllerRef.current?.abort();
      assetLoadControllerRef.current = null;
      chatbusConnectionRef.current?.close();
      chatbusConnectionRef.current = null;
      sevenTvLiveRef.current?.close();
      sevenTvLiveRef.current = null;
      if (clientRef.current) {
        clientRef.current.removeAllListeners();
        clientRef.current.disconnect().catch(err => { log.error('Error disconnecting TMI:', err); });
        clientRef.current = null;
      }
      if (alertTimeoutRef.current) {
        clearTimeout(alertTimeoutRef.current);
        alertTimeoutRef.current = null;
      }
      if (emoteRefreshTimerRef.current) {
        clearTimeout(emoteRefreshTimerRef.current);
        emoteRefreshTimerRef.current = null;
      }
      if (giftBatchRef.current.timer) {
        clearTimeout(giftBatchRef.current.timer);
        giftBatchRef.current.timer = null;
      }
      if (flushPaintsRafRef.current != null) {
        cancelAnimationFrame(flushPaintsRafRef.current);
        flushPaintsRafRef.current = null;
      }
    };
  }, []);

  const handleExpire = useCallback((id: string) => {
    removeMessagesWhere(message => message.id === id);
  }, [removeMessagesWhere]);

  const triggerAlert = useCallback((ev: SystemEvent) => {
    if (alertTimeoutRef.current) {
      clearTimeout(alertTimeoutRef.current);
    }

    setAlert(ev);
    alertTimeoutRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      setAlert(null);
      alertTimeoutRef.current = null;
    }, 6000);
  }, []);

  // Coalesce badge resolutions into a single state update per animation frame.
  const schedulePaintFlush = useCallback(() => {
    if (flushPaintsRafRef.current != null) return;
    flushPaintsRafRef.current = requestAnimationFrame(() => {
      flushPaintsRafRef.current = null;
      if (!isMountedRef.current) return;
      const badgeUpdates = pendingBadgesRef.current;
      pendingBadgesRef.current = new Map();
      const currentGen = sessionGenRef.current;
      setMessages(prev => prev.map(m => {
        if (m.sessionGen !== currentGen) return m;
        const badges = badgeUpdates.get(m.id);
        if (!badges?.length) return m;
        return {
          ...m,
          ...(badges?.length ? { cosmeticBadges: mergeBadges(m.cosmeticBadges ?? [], badges) } : {}),
        };
      }));
    });
  }, []);

  // Bulk gift sub batching handler (EmoteWall pattern: 2000ms window)
  const batchGiftSub = useCallback((username: string, count = 1) => {
    const capturedGen = sessionGenRef.current;
    const batch = giftBatchRef.current;

    if (batch.capturedGen !== undefined && batch.capturedGen !== capturedGen) {
      batch.count = 0;
      batch.users.clear();
      batch.timer = null;
    }
    batch.capturedGen = capturedGen;
    batch.count += count;
    batch.users.add(username);

    if (batch.timer) {
      clearTimeout(batch.timer);
    }

    batch.timer = setTimeout(() => {
      if (!isMountedRef.current || sessionGenRef.current !== capturedGen) {
        batch.count = 0;
        batch.users.clear();
        batch.capturedGen = undefined;
        batch.timer = null;
        return;
      }
      const users = Array.from(batch.users);
      const userList = users.length > 3
        ? `${users.slice(0, 3).join(', ')} + ${String(users.length - 3)} more`
        : users.join(', ');

      if (batch.count > 1) {
        triggerAlert({
          id: nextAlertId(),
          type: 'submysterygift',
          user: userList,
          message: `Gifted ${String(batch.count)} subs to the community!`,
          count: batch.count
        });
      } else {
        // Single sub in batch — subgift handler was suppressed (all mystery
        // gift children are handled here regardless of count), so the batch
        // fires a single submysterygift alert for count=1 too.
        triggerAlert({
          id: nextAlertId(),
          type: 'submysterygift',
          user: userList,
          message: `Gifted ${String(batch.count)} sub to the community!`,
          count: batch.count
        });
      }

      batch.count = 0;
      batch.users.clear();
      batch.capturedGen = undefined;
      batch.timer = null;
    }, 2000);
  }, [triggerAlert, nextAlertId]);

  const startSevenTvLive = useCallback(async (
    channel: string,
    sessionGeneration: number,
    signal: AbortSignal,
  ) => {
    try {
      const platformUserId = await resolveTwitchUserId(channel, signal);
      if (!platformUserId || signal.aborted || sessionGenRef.current !== sessionGeneration) return;

      const connection = await connectSevenTvLive({
        platform: 'twitch',
        platformUserId,
        cacheChannelName: channel,
        signal,
        onEmoteSetChange: (_sevenTvEmotes, info) => {
          if (signal.aborted || sessionGenRef.current !== sessionGeneration) return;
          const baseCandidates = emoteCandidatesRef.current;
          if (baseCandidates.length > 0) {
            const nextCandidates = replaceSevenTvChannelCandidates(baseCandidates, info.candidates);
            emoteCandidatesRef.current = nextCandidates;
            const merged = mergeCandidates(nextCandidates);
            chatbusEmotesRef.current = merged;
            emotesRef.current = toSketchyEmoteMap(merged);
          } else {
            // Emergency path for metadata-less snapshots: remove only the previously
            // known channel 7TV codes so global 7TV entries remain intact.
            const merged = replaceMetadataLessSevenTvChannelEmotes(
              chatbusEmotesRef.current,
              sevenTvChannelCodesRef.current,
              info.candidates,
            );
            chatbusEmotesRef.current = merged;
            emotesRef.current = toSketchyEmoteMap(merged);
          }
          sevenTvChannelCodesRef.current = new Set(info.candidates.map((candidate) => candidate.code));
          rememberEmoteSnapshot(channel, chatbusEmotesRef.current, emoteCandidatesRef.current);
          log.info(`Applied live 7TV ${info.reason} update`);
        },
        onCosmeticsInvalidated: () => { clearSevenTVCache(); },
        onError: (error) => { log.warn('7TV live update error', error); },
      });

      if (signal.aborted || sessionGenRef.current !== sessionGeneration) {
        connection.close();
        return;
      }
      sevenTvLiveRef.current?.close();
      sevenTvLiveRef.current = connection;
      sevenTvChannelCodesRef.current = new Set(connection.candidates().map((candidate) => candidate.code));
    } catch (error) {
      if (!signal.aborted && sessionGenRef.current === sessionGeneration) {
        log.warn('7TV live updates unavailable; periodic refresh remains active', error);
      }
    }
  }, []);

  const handleConnectImpl = useCallback(async (forceDirect = false): Promise<void> => {
    if (connectingRef.current) return;
    connectingRef.current = true;

    // Clear any pending gift sub batch from the previous session
    if (giftBatchRef.current.timer) {
      clearTimeout(giftBatchRef.current.timer);
    }
    giftBatchRef.current = { count: 0, users: new Set(), timer: null };

    sessionGenRef.current += 1;
    paintAdmissionRef.current.clear();
    cancelPendingLargeEmotes();
    const myGen = sessionGenRef.current;
    assetLoadControllerRef.current?.abort();
    assetLoadControllerRef.current = null;

    const currentSettings = useSettingsStore.getState().settings;
    const platform = currentSettings.platform ?? 'twitch';
    const channelToConnect = sourceTarget(platform,currentSettings.channel,currentSettings.youtubeVideoId ?? '');
    let client: tmi.Client | null = null;

    // Reconnect always retires the previous session before deciding whether a
    // replacement channel exists. Otherwise clearing the channel invalidates
    // callbacks while leaving the old transports visibly connected.
    chatbusConnectionRef.current?.close();
    chatbusConnectionRef.current = null;
    const closeSevenTvLive = () => {
      sevenTvLiveRef.current?.close();
      sevenTvLiveRef.current = null;
    };
    closeSevenTvLive();

    if (clientRef.current) {
      try {
        clientRef.current.removeAllListeners();
        await clientRef.current.disconnect();
      } catch (err) {
        console.error('Error disconnecting TMI client:', err);
      }
      clientRef.current = null;
    }

    if (!channelToConnect) {
      if (emoteRefreshTimerRef.current) {
        clearTimeout(emoteRefreshTimerRef.current);
        emoteRefreshTimerRef.current = null;
      }
      setConnected(false);
      setConnectionState('idle');
      setConnectionError(null);
      setActiveChannel(null);
      setLatency(0);
      emotesRef.current = {};
      chatbusEmotesRef.current = {};
      emoteCandidatesRef.current = [];
      sevenTvChannelCodesRef.current = new Set();
      clearAllMessages();
      connectingRef.current = false;
      return;
    }

    const assetLoadController = new AbortController();
    assetLoadControllerRef.current = assetLoadController;

    setConnected(false);
    setConnectionState('connecting');
    setConnectionError(null);

    try {
      emotesRef.current = {};
      chatbusEmotesRef.current = {};
      emoteCandidatesRef.current = [];
      sevenTvChannelCodesRef.current = new Set();
      badgesRef.current = {};
      setBadges({});
      clearAllMessages();
      clearSevenTVCache();
      clearViewerBadgeCache();
      pendingBadgesRef.current.clear();

      // Clear any existing emote refresh interval
      if (emoteRefreshTimerRef.current) {
        clearTimeout(emoteRefreshTimerRef.current);
        emoteRefreshTimerRef.current = null;
      }

      const appendMessage = (msg: ChatMessage, userId?: string, eventPlatform: ChatPlatform = 'twitch', nativeFeed = false) => {
        const msgTagged = { ...msg, sessionGen: myGen };
        if(acceptLargeEmote(msgTagged,true))return;
        // Current paint/badge enrichment is Twitch-ID based. Kick and YouTube
        // still retain their native Chatbus message fragments and role data.
        const lookup = !nativeFeed && eventPlatform === 'twitch' && settingsRef.current.sevenTVPaintsEnabled && userId && !msg.sevenTVPaint
          ? () => getSevenTVPaint(userId) : undefined;
        paintAdmissionRef.current.enqueue(msgTagged,lookup,ready=>{
          if (!isMountedRef.current || sessionGenRef.current !== myGen || assetLoadController.signal.aborted) return;
          setMessageState(previous => appendMessageWithRetirement(previous, ready, settingsRef.current.maxMessages));
          if (!nativeFeed && eventPlatform === 'twitch' && (userId || (msg.username && msg.username !== 'Anonymous'))) {
            void getViewerBadges(userId, msg.username).then(badges => {
              if (!badges.length || sessionGenRef.current !== myGen) return;
              pendingBadgesRef.current.set(msg.id, badges);
              schedulePaintFlush();
            }).catch((error: unknown) => { log.warn('User badge lookup failed', error); });
          }
        });
      };

      const handleChatbusEvent = (event: ChatEvent, nativeFeed = false) => {
        if (!isMountedRef.current || sessionGenRef.current !== myGen) return;
        if (event.message && (event.type === 'message' || event.type === 'cheer' || event.type === 'donation')) {
          appendMessage(
            toSketchyChatMessage(event.message, settingsRef.current, emotesRef.current,nativeFeed),
            event.message.user.id,
            event.platform,
            nativeFeed,
          );
        }
        const mutation = chatbusMessageMutation(event);
        if (mutation?.type === 'delete-message') {
          deleteSingleMessage(mutation.messageId);
        } else if (mutation?.type === 'clear-user') {
          removeMessagesWhere(message => Boolean(
            (mutation.userId && message.platformUserId === mutation.userId) ||
            (mutation.username && message.username.toLowerCase() === mutation.username.toLowerCase())
          ));
        } else if (mutation?.type === 'clear-all') {
          clearAllMessages();
        }
        if (
          event.type === 'subscription' || event.type === 'gift-subscription' ||
          event.type === 'cheer' || event.type === 'raid' || event.type === 'reward-redemption'
        ) {
          const systemEvent = toSketchySystemEvent(event, nextAlertId());
          if (systemEvent) triggerAlert(systemEvent);
        }
      };

      const handleChatbusState = (state: ChatConnectionState) => {
        if (!isMountedRef.current || sessionGenRef.current !== myGen) return;
        if (state === 'connected') {
          setConnected(true);
          setConnectionState('connected');
          setConnectionError(null);
          setActiveChannel(channelToConnect);
          setLatency(0);
        } else if (state === 'connecting' || state === 'reconnecting') {
          paintAdmissionRef.current.clear();
          cancelPendingLargeEmotes();
          setConnectionState('connecting');
        } else if (state === 'disconnected') {
          paintAdmissionRef.current.clear();
          cancelPendingLargeEmotes();
          setConnected(false);
          setConnectionState('disconnected');
          setActiveChannel(null);
          setLatency(0);
        } else if (state === 'error') {
          paintAdmissionRef.current.clear();
          cancelPendingLargeEmotes();
          setConnected(false);
          setConnectionState('error');
          setActiveChannel(null);
        }
      };
      const handleChatbusError = (error: Error) => {
        if (!isMountedRef.current || sessionGenRef.current !== myGen) return;
        log.warn(`Chatbus ${platform} error`, error);
        setConnectionError(error.message);
      };

      const relay = await getLocalChatbusRelayStatus(undefined, assetLoadController.signal);
      if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) return;
      const configuredRoom = relay.streamerbotRoom;
      const useStreamerbot = relay.available && configuredRoom?.platform === platform &&
        configuredRoom.target === (platform === 'youtube' ? channelToConnect : channelToConnect.toLowerCase());
      const preference = forceDirect ? 'chatbus' : nativePreference(currentSettings.chatProvider);
      if (preference !== 'chatbus' && (!useStreamerbot || preference === 'chatterino')) {
        const source = {platform,channel:channelToConnect};
        const endpoint = nativeDiscoveryAllowed(globalThis.location?.origin ?? '')
          ? await discoverChatterino(source,assetLoadController.signal) : null;
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) return;
        if (endpoint) {
          const current = () => isMountedRef.current && sessionGenRef.current === myGen && !assetLoadController.signal.aborted;
          chatbusConnectionRef.current = connectNativeFeed(endpoint,source,{
            onEvent:event=>{if(current())handleChatbusEvent(event,true);},
            onState:state=>{if(current())handleChatbusState(state);},
            onGap:()=>{if(current())clearAllMessages();},
            onFallback:async()=>{
              if(!current())return;
              if(preference==='chatterino'){
                setConnected(false);setActiveChannel(null);setConnectionState('error');
                setConnectionError('Native Chatterino feed unavailable; check channel sharing and browser permissions');
                return;
              }
              // A new direct session invalidates late native callbacks. The
              // native owner closes before invoking fallback.
              await handleConnectImpl(true);
            },
          });
          log.info('Using authorized native Chatterino feed');
          return;
        }
        if(preference==='chatterino')throw Error('Native Chatterino feed unavailable; use an approved origin and share this channel in Chatterino');
      }
      const connectLocalRelay = async () => {
        const connection = await connectChatbusRelay({
          platform,target:channelToConnect,signal:assetLoadController.signal,
          onEvent:handleChatbusEvent,onStateChange:handleChatbusState,onError:handleChatbusError,
        });
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) { connection.close(); return; }
        chatbusConnectionRef.current = connection;
        log.info(useStreamerbot ? 'Using configured local Streamer.bot relay' : `Using local Chatbus relay for ${platform} transport`);
      };
      if (platform !== 'twitch' && useStreamerbot) {
        await connectLocalRelay();
        return;
      }
      if (platform === 'tiktok') {
        if (!relay.available || !relay.platforms.includes('tiktok')) throw new Error('TikTok LIVE requires the local Sketchy Chat host');
        await connectLocalRelay();
        return;
      }
      if (platform === 'kick') {
        if (relay.available && relay.platforms.includes('kick')) {
          await connectLocalRelay();
          return;
        }
        const connection = createBrowserChatSource().connect({
          platform: 'kick',
          channel: channelToConnect,
          signal: assetLoadController.signal,
          getEmotes: () => chatbusEmotesRef.current,
          onEvent: handleChatbusEvent,
          onStateChange: handleChatbusState,
          onError: handleChatbusError,
        });
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) { connection.close(); return; }
        chatbusConnectionRef.current = connection;
        log.info('Using shared Chatbus browser realtime transport for Kick');
        return;
      }

      if (platform === 'youtube') {
        const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY?.trim() || undefined;
        const accessToken = apiKey ? undefined : (await getYouTubeLocalAccessToken()) ?? undefined;
        if (!apiKey && !accessToken) {
          if (relay.available && relay.platforms.includes('youtube') && /^[A-Za-z0-9_-]{11}$/.test(channelToConnect)) {
            await connectLocalRelay();
            return;
          }
          throw new Error('Sign in to YouTube on the local Sketchy host, or configure VITE_YOUTUBE_API_KEY');
        }
        const connection = await connectYouTubeChat({
          videoId: channelToConnect,
          apiKey,
          accessToken,
          emitInitialHistory: false,
          signal: assetLoadController.signal,
          onEvent: handleChatbusEvent,
          onStateChange: handleChatbusState,
          onError: handleChatbusError,
        });
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) { connection.close(); return; }
        chatbusConnectionRef.current = connection;
        log.info('Using Chatbus YouTube Live transport');
        return;
      }

      // Twitch keeps the richer local provider bootstrap and anonymous TMI fallback.
      const [loadedEmoteResult, loadedBadges] = await Promise.all([
        loadEmotesDetailed(channelToConnect, assetLoadController.signal),
        loadBadges(channelToConnect, assetLoadController.signal)
      ]);
      if (sessionGenRef.current !== myGen) return;
      emotesRef.current = loadedEmoteResult.emotes;
      chatbusEmotesRef.current = loadedEmoteResult.chatbusEmotes;
      emoteCandidatesRef.current = loadedEmoteResult.candidates;
      badgesRef.current = loadedBadges;
      setBadges(loadedBadges);

      // Refresh independently of the chat connection. Incomplete catalogs
      // retry promptly, then back off; successful loads restore the normal cadence.
      let recoveryDelay = 15_000;
      const active = () => isMountedRef.current && !assetLoadController.signal.aborted && sessionGenRef.current === myGen;
      const scheduleRefresh = (delay: number) => {
        if (!active()) return;
        emoteRefreshTimerRef.current = setTimeout(() => {
          emoteRefreshTimerRef.current = null;
          void refreshEmotes();
        }, delay);
      };
      const refreshEmotes = async () => {
        if (!active()) return;
        let complete = false;
        try {
          const refreshed = await loadEmotesDetailed(channelToConnect, assetLoadController.signal, true);
          if (!active()) return;
          emotesRef.current = refreshed.emotes;
          chatbusEmotesRef.current = refreshed.chatbusEmotes;
          emoteCandidatesRef.current = refreshed.candidates;
          complete = refreshed.complete;
          clearSevenTVCache();
          log.info(`Refreshed emote set: ${String(Object.keys(refreshed.emotes).length)} emotes`);
        } catch (e) {
          if (!active()) return;
          log.warn('Failed to refresh emote set', e);
        }
        if (complete) {
          recoveryDelay = 15_000;
          scheduleRefresh(300_000);
        } else {
          scheduleRefresh(recoveryDelay);
          recoveryDelay = Math.min(300_000, recoveryDelay * 2);
        }
      };
      scheduleRefresh(loadedEmoteResult.complete ? 300_000 : recoveryDelay);
      if (!loadedEmoteResult.complete) recoveryDelay *= 2;

      const sevenTvReady = startSevenTvLive(channelToConnect, myGen, assetLoadController.signal);

      if (useStreamerbot) {
        await sevenTvReady;
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) return;
        await connectLocalRelay();
        return;
      }

      const eventSubToken = import.meta.env.VITE_TWITCH_ACCESS_TOKEN?.trim().replace(/^oauth:/i, '');
      if (eventSubToken) {
        // EventSub normalization asks getUserEmotes synchronously for each incoming message.
        // Wait until the 7TV live handle exists so early messages cannot race personal-emote readiness.
        await sevenTvReady;
        if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) return;
        try {
          const connection = await connectTwitchChat({
            channel: channelToConnect,
            accessToken: eventSubToken,
            clientId: import.meta.env.VITE_TWITCH_CLIENT_ID?.trim() || undefined,
            signal: assetLoadController.signal,
            getEmotes: () => chatbusEmotesRef.current,
            getUserEmotes: (userId) => sevenTvLiveRef.current?.personalEmotes(userId) ?? {},
            onEvent: handleChatbusEvent,
            onStateChange: handleChatbusState,
            onError: handleChatbusError,
          });

          if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) {
            connection.close();
            return;
          }
          chatbusConnectionRef.current = connection;
          log.info('Using Chatbus EventSub Twitch transport');
          return;
        } catch (error) {
          if (assetLoadController.signal.aborted || sessionGenRef.current !== myGen) return;
          log.warn('Chatbus EventSub unavailable; falling back to anonymous TMI', error);
        }
      }

      client = new tmi.Client({
        channels: [channelToConnect],
        connection: {
          reconnect: true,
          maxReconnectAttempts: 20,
          reconnectInterval: 2000,
          maxReconnectInterval: 30000, // cap backoff at 30s
          reconnectDecay: 1.5,         // exponential backoff multiplier (2s → 3s → 4.5s → 6.75s → ...)
          secure: true,
        },
        options: {
          debug: false,
          messagesLogLevel: 'warn', // suppress per-message console.info spam (default is 'info')
          skipMembership: true, // skip JOIN/PART events — reduces traffic on popular channels
          skipUpdatingEmotesets: true, // skip emotesets API call — overlay uses its own BTTV/7TV/FFZ loader
        },
      });

      const CONNECT_TIMEOUT_MS = 15000;

      // TMI emits raw_message before its synchronous parsed callbacks. Keep
      // just the current PRIVMSG (not a history/cache), and use only an exact ID.
      let pendingIrc: string | undefined;
      client.on('raw_message', (raw: { command?: unknown; raw?: unknown }) => {
        pendingIrc = raw.command === 'PRIVMSG' && typeof raw.raw === 'string' ? raw.raw : undefined;
      });
      const buildMessage = (tags: tmi.ChatUserstate, rawMessage: string): ChatMessage => {
        const raw = pendingIrc;
        pendingIrc = undefined;
        const projected = raw ? toSketchyAnonymousTwitchMessage(raw, channelToConnect, settingsRef.current,
          emotesRef.current, chatbusEmotesRef.current, userId => sevenTvLiveRef.current?.personalEmotes(userId) ?? {}) : null;
        if (projected && projected.id === tags.id) return projected;
        const fallback = buildChatMessage(tags, rawMessage, settingsRef.current, emotesRef.current);
        if (tags['message-type'] === 'action') fallback.parsedContent.unshift({ type: 'text', content: '* ' });
        return fallback;
      };

      // TMI emits both action and message for /me: consume only message.
      client.on('message', (_channel, tags, message, self) => {
        if (self || clientRef.current !== client) return;
        const newMessage = buildMessage(tags, message);
        appendMessage(newMessage, tags['user-id']);
      });

      client.on('subscription', (channel, username, methods, message) => {
        if (clientRef.current !== client) return;
        triggerAlert({ id: nextAlertId(), type: 'sub', user: username, message: message || 'Subscribed!' });
      });
      client.on('resub', (channel, username, streakMonths, message, tags, methods) => {
        if (clientRef.current !== client) return;
        triggerAlert({ id: nextAlertId(), type: 'resub', user: username, message: message || `Resubbed for ${String(streakMonths)} months!`, count: streakMonths, streakMonths });
      });
      client.on('subgift', (channel, username, streakMonths, recipient, methods, tags) => {
        if (clientRef.current !== client) return;
        const isMysteryGiftChild = Boolean(tags['msg-param-origin-id']);
        // Mystery gift children are always handled by the submysterygift event,
        // regardless of totalCount (a count=1 community gift still fires both events).
        // Suppressing the individual alert here avoids duplicate alerts.
        if (!isMysteryGiftChild) {
          triggerAlert({ id: nextAlertId(), type: 'subgift', user: recipient, message: `${username} gifted a sub to ${recipient}!` });
        }
      });
      client.on('submysterygift', (channel, username, count, methods, tags) => {
        if (clientRef.current !== client) return;
        batchGiftSub(username, count);
      });
      client.on('cheer', (channel, userstate, message) => {
        if (clientRef.current !== client) return;
        if (pendingIrc) appendMessage(buildMessage(userstate, message), userstate['user-id']);
        triggerAlert({
          id: nextAlertId(),
          type: 'bits',
          user: userstate['display-name'] ?? userstate.username ?? 'Anonymous',
          message,
          count: parseInt(userstate.bits ?? '0', 10) || 0
        });
      });
      client.on('raided', (channel, username, viewers) => {
        if (clientRef.current !== client) return;
        triggerAlert({ id: nextAlertId(), type: 'raid', user: username, message: `Raid: ${String(viewers)}`, count: viewers });
      });
      client.on('hosted', (channel, username, viewers, autohost) => {
        if (clientRef.current !== client) return;
        triggerAlert({ id: nextAlertId(), type: 'hosted', user: username, message: `Hosting with ${String(viewers)} viewer(s)${autohost ? ' (auto)' : ''}`, count: viewers });
      });
      client.on('redeem', (channel, username, rewardType, tags, message) => {
        if (clientRef.current !== client) return;
        triggerAlert({ id: nextAlertId(), type: 'redeem', user: username, message: message || `Redeemed: ${rewardType}`, rewardName: rewardType });
      });

      // Anonymous TMI fallback also exposes CLEARMSG (single-message deletes).
      client.on('messagedeleted', (_channel, _username, _text, tags) => {
        if (clientRef.current !== client) return;
        const messageId = tags['target-msg-id'];
        if (typeof messageId === 'string' && messageId) deleteSingleMessage(messageId);
      });

      client.on('clearchat', (channel) => {
        if (clientRef.current !== client) return;
        clearAllMessages();
      });

      client.on('ban', (channel, username) => {
        if (clientRef.current !== client) return;
        removeMessagesWhere(message => message.username?.toLowerCase() === username.toLowerCase());
      });

      client.on('timeout', (channel, username) => {
        if (clientRef.current !== client) return;
        removeMessagesWhere(message => message.username?.toLowerCase() === username.toLowerCase());
      });

      client.on('connected', (addr, port) => {
        if (clientRef.current !== client) return;
        console.debug(`Connected to ${addr}:${String(port)}`);
        setConnected(true);
        setConnectionState('connected');
        setConnectionError(null);
        setActiveChannel(channelToConnect);
      });

      client.on('disconnected', (reason) => {
        if (clientRef.current !== client) return;
        console.debug(`Disconnected: ${reason}`);
        cancelPendingLargeEmotes();
        setConnected(false);
        setConnectionState('disconnected');
        setActiveChannel(null);
        setLatency(0);
        setConnectionError(prev => prev || `Disconnected from Twitch: ${reason || 'unknown reason'}`);
      });

      client.on('maxreconnect', () => {
        if (clientRef.current !== client) return;
        console.debug('Max reconnect attempts reached');
        setConnectionState('error');
        setConnectionError('Max reconnect attempts reached. Please reconnect manually.');
        setConnected(false);
        setActiveChannel(null);
        clearAllMessages();
      });

      client.on('reconnect', () => {
        if (clientRef.current !== client) return;
        paintAdmissionRef.current.clear();
        cancelPendingLargeEmotes();
        setConnectionState('connecting'); // show reconnecting UI
      });

      client.on('pong', (delay) => {
        if (clientRef.current !== client) return;
        setLatency(delay);
      });

      clientRef.current = client;
      
      // Add connection timeout
      let connectTimeoutId: number | undefined;
      const connectTimeout = new Promise<never>((_, reject) => {
        connectTimeoutId = window.setTimeout(() => {
          reject(new Error('Connection timed out after 15 seconds'));
        }, CONNECT_TIMEOUT_MS);
      });

      try {
        await Promise.race([client.connect(), connectTimeout]);
      } finally {
        if (connectTimeoutId != null) window.clearTimeout(connectTimeoutId);
      }
    } catch (err) {
      if(sessionGenRef.current!==myGen)return;
      assetLoadController.abort();
      paintAdmissionRef.current.clear();
      chatbusConnectionRef.current?.close();
      chatbusConnectionRef.current = null;
      closeSevenTvLive();
      // Clear emote refresh interval on failed connection
      if (emoteRefreshTimerRef.current) {
        clearTimeout(emoteRefreshTimerRef.current);
        emoteRefreshTimerRef.current = null;
      }
      if (client) {
        try {
          client.removeAllListeners();
          await client.disconnect();
        } catch (disconnectErr) {
          log.error('Error disconnecting failed TMI client:', disconnectErr);
        }
        if (clientRef.current === client) {
          clientRef.current = null;
        }
      }
      log.error("Connection failed", err);
      setConnectionState('error');
      setConnected(false);
      setActiveChannel(null);
      setConnectionError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      if(sessionGenRef.current===myGen)connectingRef.current = false;
    }
  }, [triggerAlert, batchGiftSub, nextAlertId, schedulePaintFlush, startSevenTvLive, deleteSingleMessage, cancelPendingLargeEmotes]);

  // handleConnectImpl is a stable useCallback (its deps are all stable
  // useCallbacks), so it can be returned directly without the stale-closure
  // risk that the previous handleConnectRef indirection was guarding against.
  const handleConnect = useCallback(() => handleConnectImpl(false), [handleConnectImpl]);

  const handleDisconnect = useCallback(async () => {
    sessionGenRef.current += 1; // invalidate any in-flight handleConnectImpl
    paintAdmissionRef.current.clear();
    cancelPendingLargeEmotes();
    assetLoadControllerRef.current?.abort();
    assetLoadControllerRef.current = null;
    connectingRef.current = false;
    chatbusConnectionRef.current?.close();
    chatbusConnectionRef.current = null;
    sevenTvLiveRef.current?.close();
    sevenTvLiveRef.current = null;
    if (clientRef.current) {
      try {
        clientRef.current.removeAllListeners();
        await clientRef.current.disconnect();
      } catch (err) {
        log.error('Error disconnecting TMI client:', err);
      }
      clientRef.current = null;
    }
    
    // Clear emote refresh interval
    if (emoteRefreshTimerRef.current) {
      clearTimeout(emoteRefreshTimerRef.current);
      emoteRefreshTimerRef.current = null;
    }
    
    setConnected(false);
    setConnectionState('idle');
    setConnectionError(null);
    setActiveChannel(null);
    setLatency(0);
    emotesRef.current = {};
    chatbusEmotesRef.current = {};
    emoteCandidatesRef.current = [];
    sevenTvChannelCodesRef.current = new Set();
    clearAllMessages();
  }, [cancelPendingLargeEmotes, clearAllMessages]);

  const clearMessages = useCallback(() => {
    clearAllMessages();
  }, []);

   return {
    connected,
    largeEmote,
    markLargeEmoteReady,
    messages,
    retiringMessages,
    clearMessages,
    cullOffscreenMessages,
    alert,
    setAlert,
    badges,
    connectionState,
    connectionError,
    latency,
    activeChannel,
    handleConnect,
    handleDisconnect,
    handleExpire,
  };
};
