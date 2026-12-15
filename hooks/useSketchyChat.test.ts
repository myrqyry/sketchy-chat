import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const eventSubClose = vi.hoisted(() => vi.fn());
const sevenTvClose = vi.hoisted(() => vi.fn());
const connectTwitchChat = vi.hoisted(() => vi.fn());
const connectKickChat = vi.hoisted(() => vi.fn());
const connectBrowser = vi.hoisted(() => vi.fn<(options: {platform:'kick';channel:string;signal?:AbortSignal;onStateChange?:(state:'connected')=>void})=>{close:()=>void}>());
const connectChatbusRelay = vi.hoisted(() => vi.fn());
const getLocalChatbusRelayStatus = vi.hoisted(() => vi.fn());
const connectYouTubeChat = vi.hoisted(() => vi.fn());
const connectSevenTvLive = vi.hoisted(() => vi.fn());
const resolveTwitchUserId = vi.hoisted(() => vi.fn());
const getViewerBadges = vi.hoisted(() => vi.fn());
const getYouTubeLocalAccessToken = vi.hoisted(() => vi.fn());
const nativeClose=vi.hoisted(()=>vi.fn());
const nativeAllowed=vi.hoisted(()=>vi.fn(()=>false));
const discoverNative=vi.hoisted(()=>vi.fn());
const connectNative=vi.hoisted(()=>vi.fn());
vi.mock('../utils/chatterinoSource',async(importOriginal)=>({
 ...await importOriginal<typeof import('../utils/chatterinoSource')>(),
 nativeDiscoveryAllowed:nativeAllowed,discoverChatterino:discoverNative,connectNativeFeed:connectNative,
}));

vi.mock('@myrqyry/chatbus', async (importOriginal) => ({
  ...await importOriginal<typeof import('@myrqyry/chatbus')>(),
  connectTwitchChat,
  connectKickChat,
  connectYouTubeChat,
  connectSevenTvLive,
  resolveTwitchUserId,
  mergeCandidates: vi.fn(() => ({})),
  mergeBadges: vi.fn((...groups: unknown[][]) => groups.flat()),
  replaceSevenTvChannelCandidates: vi.fn((_base, next) => next),
}));

vi.mock('@myrqyry/chatbus/relay',()=>({connectChatbusRelay}));
vi.mock('../utils/chatbusRelay',()=>({getLocalChatbusRelayStatus}));
vi.mock('@myrqyry/chatbus/browser',()=>({createBrowserChatSource:()=>({connect:connectBrowser})}));

vi.mock('tmi.js', () => ({
  default: { Client: vi.fn() },
}));

vi.mock('../utils/emoteLoader', () => ({
  loadEmotesDetailed: vi.fn(() => Promise.resolve({
    emotes: {},
    chatbusEmotes: {},
    candidates: [],
    complete: true,
    fromCache: false,
  })),
  rememberEmoteSnapshot: vi.fn(),
  replaceMetadataLessSevenTvChannelEmotes: vi.fn((current) => current),
  toSketchyEmoteMap: vi.fn(() => ({})),
}));


vi.mock('../utils/localOAuth',()=>({
  getYouTubeLocalAccessToken,
}));
vi.mock('../utils/viewerBadges', () => ({
  getViewerBadges,
  clearViewerBadgeCache: vi.fn(),
}));

vi.mock('../utils/badgeLoader', () => ({
  loadBadges: vi.fn(() => Promise.resolve({})),
}));

vi.mock('../utils/sevenTVLoader', () => ({
  getSevenTVPaint: vi.fn(() => Promise.resolve(null)),
  clearSevenTVCache: vi.fn(),
}));

import { getSevenTVPaint } from '../utils/sevenTVLoader';
import type { SevenTVPaint } from '../types';
import { loadEmotesDetailed } from '../utils/emoteLoader';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { useSettingsStore } from '../stores/settingsStore';
import { useSketchyChat } from './useSketchyChat';

describe('useSketchyChat transport lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSevenTVPaint).mockResolvedValue(null);
    nativeAllowed.mockReturnValue(false);
    discoverNative.mockResolvedValue(null);
    connectNative.mockImplementation((_endpoint,_source,cb)=>{cb.onState('connected');return {close:nativeClose};});
    vi.stubEnv('VITE_TWITCH_ACCESS_TOKEN', 'test-token');
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(callback, 0));
    vi.stubGlobal('cancelAnimationFrame', clearTimeout);
    getViewerBadges.mockResolvedValue([]);
    getYouTubeLocalAccessToken.mockResolvedValue(null);
    getLocalChatbusRelayStatus.mockResolvedValue({available:false,protocol:1,platforms:[]});
    connectChatbusRelay.mockImplementation((options)=>{options.onStateChange?.('connected');return Promise.resolve({close:eventSubClose});});
    resolveTwitchUserId.mockResolvedValue('1234');
    connectSevenTvLive.mockResolvedValue({
      close: sevenTvClose,
      candidates: () => [],
      personalEmotes: () => ({}),
    });
    connectTwitchChat.mockImplementation((options) => {
      options.onStateChange?.('connected');
      return Promise.resolve({ close: eventSubClose });
    });
    connectBrowser.mockImplementation((options) => {
      options.onStateChange?.('connected');
      return { close: eventSubClose };
    });
    connectYouTubeChat.mockImplementation((options) => {
      options.onStateChange?.('connected');
      return Promise.resolve({ liveChat:{liveChatId:'live-1',videoId:options.videoId}, close: eventSubClose });
    });
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS,
      channel: 'streamer',
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    useSettingsStore.getState().actions.replaceSettings({ ...DEFAULT_SETTINGS });
  });

  it('owns one Chatterino feed in auto mode and falls back without a second native probe',async()=>{
    nativeAllowed.mockReturnValue(true);
    discoverNative.mockResolvedValue('http://127.0.0.1:5220/events?token='+'a'.repeat(64));
    const settings={...DEFAULT_SETTINGS,channel:'streamer',chatProvider:'auto' as const};
    useSettingsStore.getState().actions.replaceSettings(settings);
    const {result,unmount}=renderHook(()=>useSketchyChat(settings));
    try {
      await act(async()=>{await result.current.handleConnect();});
      expect(connectNative).toHaveBeenCalledOnce();
      expect(connectTwitchChat).not.toHaveBeenCalled();
      expect(result.current.connected).toBe(true);
      const callbacks=connectNative.mock.calls[0][2];
      act(()=>{callbacks.onEvent({type:'message',platform:'twitch',channelName:'streamer',timestamp:1,message:{id:'native-1',platform:'twitch',channelName:'streamer',user:{platform:'twitch',username:'ink'},timestamp:1,text:'hello',fragments:[{type:'text',text:'hello'}]}});});
      expect(result.current.messages.map(m=>m.id)).toEqual(['native-1']);
      await act(async()=>{await callbacks.onFallback();});
      expect(nativeClose).toHaveBeenCalled();
      expect(connectTwitchChat).toHaveBeenCalledOnce();
      expect(discoverNative).toHaveBeenCalledOnce();
    }finally{unmount();}
  });

  it('never silently falls back for native-only selection, or discovers in direct-only mode',async()=>{
    nativeAllowed.mockReturnValue(true);
    const settings={...DEFAULT_SETTINGS,channel:'streamer',chatProvider:'chatterino' as const};
    useSettingsStore.getState().actions.replaceSettings(settings);
    const {result,unmount}=renderHook(()=>useSketchyChat(settings));
    try{
      await act(async()=>{await result.current.handleConnect();});
      expect(result.current.connectionState).toBe('error');
      expect(connectTwitchChat).not.toHaveBeenCalled();
      expect(discoverNative).toHaveBeenCalledOnce();
      useSettingsStore.getState().actions.replaceSettings({...settings,chatProvider:'chatbus'});
      await act(async()=>{await result.current.handleConnect();});
      expect(discoverNative).toHaveBeenCalledOnce();
      expect(connectTwitchChat).toHaveBeenCalledOnce();
    }finally{unmount();}
  });

  it('retries degraded Twitch catalogs without reconnecting and cancels on disconnect', async () => {
    vi.useFakeTimers();
    const load=vi.mocked(loadEmotesDetailed);
    const degraded={emotes:{},chatbusEmotes:{},candidates:[],complete:false,fromCache:false};
    load.mockResolvedValueOnce(degraded).mockResolvedValueOnce(degraded).mockResolvedValueOnce({...degraded,complete:true});
    const {result,unmount}=renderHook(()=>useSketchyChat({...DEFAULT_SETTINGS,channel:'streamer'}));
    try {
      await act(async()=>{await result.current.handleConnect();});
      expect(result.current.connected).toBe(true);
      expect(load).toHaveBeenCalledTimes(1);
      await act(async()=>{await vi.advanceTimersByTimeAsync(15_000);});
      expect(load).toHaveBeenCalledTimes(2);
      await act(async()=>{await vi.advanceTimersByTimeAsync(30_000);});
      expect(load).toHaveBeenCalledTimes(3);
      expect(connectTwitchChat).toHaveBeenCalledTimes(1);
      await act(async()=>{await result.current.handleDisconnect();});
      await act(async()=>{await vi.advanceTimersByTimeAsync(300_000);});
      expect(load).toHaveBeenCalledTimes(3);
    } finally {unmount();vi.useRealTimers();}
  });

  it('admits painted messages only after their initial paint resolves, in arrival order',async()=>{
    let resolvePaint!:(value:SevenTVPaint|null)=>void;
    const paint={layers:[{color:'#ff0055',opacity:1}]};
    vi.mocked(getSevenTVPaint).mockImplementationOnce(()=>new Promise(resolve=>{resolvePaint=resolve;}));
    const {result,unmount}=renderHook(()=>useSketchyChat({...DEFAULT_SETTINGS,channel:'streamer'}));
    try{
      await act(async()=>{await result.current.handleConnect();});
      const emit=connectTwitchChat.mock.calls[0][0].onEvent;
      const send=(id:string,user:string)=>emit({type:'message',platform:'twitch',timestamp:1,message:{id,platform:'twitch',channelName:'streamer',timestamp:1,user:{platform:'twitch',id:user,username:user},text:'hello',fragments:[{type:'text',text:'hello'}]}});
      await act(async()=>{send('painted','a');send('plain','b');await Promise.resolve();});
      expect(result.current.messages).toEqual([]);
      await act(async()=>{resolvePaint(paint);await Promise.resolve();});
      expect(result.current.messages.map(m=>m.id)).toEqual(['painted','plain']);
      expect(result.current.messages[0].sevenTVPaint).toEqual(paint);
    }finally{unmount();}
  });

  it('bounds the wait and never repaints or revives a moderated pending row',async()=>{
    vi.useFakeTimers();
    const resolvers:((value:SevenTVPaint|null)=>void)[]=[];
    vi.mocked(getSevenTVPaint).mockImplementation(()=>new Promise(resolve=>resolvers.push(resolve)));
    const {result,unmount}=renderHook(()=>useSketchyChat({...DEFAULT_SETTINGS,channel:'streamer'}));
    try{
      await act(async()=>{await result.current.handleConnect();});
      const emit=connectTwitchChat.mock.calls[0][0].onEvent;
      const send=(id:string)=>emit({type:'message',platform:'twitch',timestamp:1,message:{id,platform:'twitch',channelName:'streamer',timestamp:1,user:{platform:'twitch',id:id,username:id},text:'hello',fragments:[{type:'text',text:'hello'}]}});
      act(()=>{send('deleted');send('slow');emit({type:'message-delete',platform:'twitch',timestamp:2,data:{messageId:'deleted'}});});
      await act(async()=>{await vi.advanceTimersByTimeAsync(750);});
      expect(result.current.messages.map(m=>m.id)).toEqual(['slow']);
      await act(async()=>{for(const resolve of resolvers)resolve({layers:[{color:'#ff0055',opacity:1}]});await Promise.resolve();});
      expect(result.current.messages.map(m=>m.id)).toEqual(['slow']);
      expect(result.current.messages[0].sevenTVPaint).toBeUndefined();
    }finally{unmount();vi.useRealTimers();vi.mocked(getSevenTVPaint).mockResolvedValue(null);}
  });

  it('attaches resolved user badges to the actual incoming Chatbus message without changing its native roles', async () => {
    const badge = { id: 'b1', provider: 'bttv', scope: 'user',
      images: [{ url: 'https://cdn.example/b1.svg' }] };
    getViewerBadges.mockResolvedValue([badge]);
    const { result, unmount } = renderHook(() => useSketchyChat({
      ...DEFAULT_SETTINGS, channel: 'streamer',
    }));
    await act(async () => { await result.current.handleConnect(); });
    const connectOptions = connectTwitchChat.mock.calls[0][0];
    await act(async () => {
      connectOptions.onEvent({
        type: 'message', platform: 'twitch', timestamp: 17,
        message: {
          id: 'message-1', platform: 'twitch', channelName: 'streamer',
          user: { platform: 'twitch', id: '42', username: 'viewer',
            badgeRefs: [{ id: 'subscriber', version: '12', provider: 'twitch' }] },
          text: 'hi', fragments: [{ type: 'text', text: 'hi' }], timestamp: 17,
        },
      });
      await new Promise(resolve => setTimeout(resolve, 20));
    });
    expect(getViewerBadges).toHaveBeenCalledWith('42', 'viewer');
    expect(result.current.messages[0]).toMatchObject({
      id: 'message-1', badges: { subscriber: '12' },
      cosmeticBadges: [badge],
    });
    unmount();
  });

  it('retires active transports and resets UI state when reconnecting with an empty channel', async () => {
    const { result, unmount } = renderHook(() => useSketchyChat({
      ...DEFAULT_SETTINGS,
      channel: 'streamer',
    }));

    await act(async () => {
      await result.current.handleConnect();
    });

    expect(result.current.connected).toBe(true);
    expect(result.current.activeChannel).toBe('streamer');
    expect(result.current.connectionState).toBe('connected');
    act(() => {
      useSettingsStore.getState().actions.replaceSettings({
        ...DEFAULT_SETTINGS,
        channel: '',
      });
    });

    await act(async () => {
      await result.current.handleConnect();
    });

    expect(eventSubClose).toHaveBeenCalledTimes(1);
    expect(sevenTvClose).toHaveBeenCalledTimes(1);
    expect(connectTwitchChat).toHaveBeenCalledTimes(1);
    expect(result.current.connected).toBe(false);
    expect(result.current.activeChannel).toBeNull();
    expect(result.current.connectionState).toBe('idle');
    expect(result.current.connectionError).toBeNull();

    unmount();
  });

  it('routes parsed emote commands into a separate display and moderation removes them',async()=>{
    const {result,unmount}=renderHook(()=>useSketchyChat({...DEFAULT_SETTINGS,sevenTVPaintsEnabled:false,channel:'streamer'}));
    await act(async()=>{await result.current.handleConnect();});
    const emit=connectTwitchChat.mock.calls[0][0].onEvent;
    const message={id:'big-command',platform:'twitch',channelName:'streamer',user:{platform:'twitch',id:'u1',username:'viewer'},
      text:'!bigemote Kappa',fragments:[{type:'text',text:'!bigemote '},{type:'emote',text:'Kappa',
        emote:{id:'25',code:'Kappa',url:'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0',provider:'twitch'},overlays:[],modifiers:[]}],timestamp:17};
    vi.useFakeTimers();
    act(()=>{void emit({type:'message',platform:'twitch',timestamp:17,message});vi.advanceTimersByTime(1000);});
    expect(result.current.largeEmote?.emote.alt).toBe('Kappa');
    expect(result.current.messages).toEqual([]);
    act(()=>{void emit({type:'message',platform:'twitch',timestamp:18,message:{...message,id:'normal',text:'hello',fragments:[{type:'text',text:'hello'}]}});});
    expect(result.current.messages.map(m=>m.id)).toEqual(['normal']);
    act(()=>{void emit({type:'message-delete',platform:'twitch',timestamp:19,data:{messageId:'big-command'}});});
    expect(result.current.largeEmote).toBeNull();
    expect(result.current.messages.map(m=>m.id)).toEqual(['normal']);
    unmount();
    vi.useRealTimers();
  });

  it('cancels pending large emotes on timeout without delaying normal chat', async () => {
    const {result,unmount}=renderHook(()=>useSketchyChat({...DEFAULT_SETTINGS,sevenTVPaintsEnabled:false,channel:'streamer'}));
    await act(async()=>{await result.current.handleConnect();});
    vi.useFakeTimers();
    try {
      const emit=connectTwitchChat.mock.calls[0][0].onEvent;
      const send=(id:string,user:string,big:boolean)=>emit({type:'message',platform:'twitch',timestamp:17,message:{
        id,platform:'twitch',channelName:'streamer',user:{platform:'twitch',id:user,username:user},timestamp:17,
        text:big?'!bigemote Kappa':'hello',fragments:big?[{type:'text',text:'!bigemote '},{type:'emote',text:'Kappa',emote:{id:'25',code:'Kappa',url:'https://example.com/emote.png',provider:'twitch'},overlays:[],modifiers:[]}]:[{type:'text',text:'hello'}],
      }});
      act(()=>{send('spam-one','spam',true);send('spam-two','spam',true);send('normal','viewer',false);});
      expect(result.current.largeEmote).toBeNull();
      expect(result.current.messages.map(m=>m.id)).toEqual(['normal']);
      act(()=>{vi.advanceTimersByTime(700);emit({type:'user-timeout',platform:'twitch',timestamp:18,user:{id:'spam',username:'spam'}});vi.advanceTimersByTime(300);});
      expect(result.current.largeEmote).toBeNull();
      act(()=>{send('good','viewer',true);vi.advanceTimersByTime(1000);});
      expect(result.current.largeEmote?.message.id).toBe('good');
    } finally {unmount();vi.useRealTimers();}
  });

  it('keeps overflow messages visually retiring until their exit completes, without exceeding the active cap', async () => {
    const {result, unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, channel:'streamer', maxMessages:1,
    }));
    await act(async()=>{await result.current.handleConnect();});
    const emit=connectTwitchChat.mock.calls[0][0].onEvent;
    const event=(id:string)=>({
      type:'message', platform:'twitch', timestamp:17,
      message:{
        id, platform:'twitch', channelName:'streamer',
        user:{platform:'twitch',id:'u1',username:'viewer'},
        text:'hello '+id, fragments:[{type:'text',text:'hello '+id}],timestamp:17,
      },
    });
    await act(async()=>{emit(event('one')); emit(event('two'));await Promise.resolve();});
    expect(result.current.messages.map(message=>message.id)).toEqual(['two']);
    expect(result.current.retiringMessages.map(message=>message.id)).toEqual(['one']);
    act(()=>{result.current.handleExpire('one');});
    expect(result.current.retiringMessages).toEqual([]);
    expect(result.current.messages.map(message=>message.id)).toEqual(['two']);
    unmount();
  });

  it('releases offscreen active messages in one batch without cancelling retiring exits', async () => {
    const { result, unmount } = renderHook(() => useSketchyChat({
      ...DEFAULT_SETTINGS,sevenTVPaintsEnabled:false, channel: 'streamer', maxMessages: 2,
    }));
    await act(async () => { await result.current.handleConnect(); });
    const emit = connectTwitchChat.mock.calls[0][0].onEvent;
    const event = (id: string) => ({
      type: 'message', platform: 'twitch', timestamp: 17,
      message: {
        id, platform: 'twitch', channelName: 'streamer',
        user: { platform: 'twitch', id: 'u1', username: 'viewer' },
        text: 'hello ' + id, fragments: [{type: 'text', text: 'hello ' + id}], timestamp: 17,
      },
    });
    act(() => { emit(event('old')); emit(event('middle')); emit(event('new')); });
    expect(result.current.messages.map(m => m.id)).toEqual(['middle', 'new']);
    expect(result.current.retiringMessages.map(m => m.id)).toEqual(['old']);
    act(() => { result.current.cullOffscreenMessages(['old', 'middle', 'missing']); });
    expect(result.current.messages.map(m => m.id)).toEqual(['new']);
    expect(result.current.retiringMessages.map(m => m.id)).toEqual(['old']);
    unmount();
  });

  it('animates one Chatbus delete without keeping the message in active chat, then fully releases it',async()=>{
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS,channel:'streamer',deleteAnimation:'scribble',
    }));
    await act(async()=>{await result.current.handleConnect();});
    const emit=connectTwitchChat.mock.calls[0][0].onEvent;
    await act(async()=>{await Promise.resolve(emit({
      type:'message',platform:'twitch',timestamp:17,
      message:{
        id:'target',platform:'twitch',channelName:'streamer',
        user:{platform:'twitch',id:'u1',username:'viewer'},
        text:'delete me',fragments:[{type:'text',text:'delete me'}],timestamp:17,
      },
    }));});
    expect(result.current.messages.map(m=>m.id)).toEqual(['target']);
    await act(async()=>{await Promise.resolve(emit({type:'message-delete',platform:'twitch',timestamp:18,data:{messageId:'target'}}));});
    expect(result.current.messages).toHaveLength(0);
    expect(result.current.retiringMessages).toHaveLength(1);
    expect(result.current.retiringMessages[0].deletionStyle).toBe('scribble');
    act(()=>{result.current.handleExpire('target');});
    expect(result.current.retiringMessages).toHaveLength(0);
    unmount();
  });

  it('supports instant removal on explicit none, without any visual retirement',async()=>{
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS,channel:'streamer',deleteAnimation:'none',
    }));
    await act(async()=>{await result.current.handleConnect();});
    const emit=connectTwitchChat.mock.calls[0][0].onEvent;
    await act(async()=>{await Promise.resolve(emit({
      type:'message',platform:'twitch',timestamp:17,
      message:{id:'target',platform:'twitch',channelName:'streamer',
        user:{platform:'twitch',id:'u1',username:'viewer'},
        text:'delete me',fragments:[{type:'text',text:'delete me'}],timestamp:17},
    }));});
    await act(async()=>{await Promise.resolve(emit({type:'message-delete',platform:'twitch',timestamp:18,data:{messageId:'target'}}));});
    expect(result.current.messages).toHaveLength(0);
    expect(result.current.retiringMessages).toHaveLength(0);
    unmount();
  });

  it('does not let moderation preserve an already-retiring message', async()=>{
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, channel:'streamer', maxMessages:1,
    }));
    await act(async()=>{await result.current.handleConnect();});
    const emit=connectTwitchChat.mock.calls[0][0].onEvent;
    const event=(id:string)=>({
      type:'message', platform:'twitch', timestamp:17,
      message:{
        id, platform:'twitch', channelName:'streamer',
        user:{platform:'twitch',id:'u1',username:'viewer'},
        text:'hello',fragments:[{type:'text',text:'hello'}],timestamp:17,
      },
    });
    await act(async()=>{emit(event('one')); emit(event('two'));await Promise.resolve();});
    expect(result.current.retiringMessages.map(m=>m.id)).toEqual(['one']);
    act(()=>{emit({type:'message-delete',platform:'twitch',timestamp:19,
      data:{messageId:'one'}});});
    expect(result.current.retiringMessages).toHaveLength(0);
    act(()=>{emit({type:'system', platform:'twitch',timestamp:20,
      data:{kind:'chat-clear'}});});
    expect(result.current.messages).toHaveLength(0);
    unmount();
  });


  it('uses the local Chatbus relay for Kick when the host advertises it', async () => {
    getLocalChatbusRelayStatus.mockResolvedValue({available:true,protocol:1,platforms:['kick']});
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS, platform:'kick', channel:'kickstreamer',
    });
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, platform:'kick', channel:'kickstreamer',
    }));
    await act(async()=>{await result.current.handleConnect();});
    expect(connectChatbusRelay).toHaveBeenCalledTimes(1);
    expect(connectChatbusRelay.mock.calls[0][0]).toMatchObject({platform:'kick',target:'kickstreamer'});
    expect(connectKickChat).not.toHaveBeenCalled();
    expect(connectBrowser).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(true);
    unmount();
  });

  it('uses the shared Chatbus browser source when no relay is available', async () => {
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS, platform:'kick', channel:'kickstreamer',
    });
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, platform:'kick', channel:'kickstreamer',
    }));
    await act(async()=>{await result.current.handleConnect();});
    expect(connectKickChat).not.toHaveBeenCalled();
    expect(connectBrowser).toHaveBeenCalledTimes(1);
    expect(connectBrowser.mock.calls[0][0]).toMatchObject({platform:'kick',channel:'kickstreamer'});
    expect(connectTwitchChat).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(true);
    unmount();
  });

  it('prefers configured official YouTube credentials even with a public local relay', async () => {
    vi.stubEnv('VITE_YOUTUBE_API_KEY','youtube-key');
    getLocalChatbusRelayStatus.mockResolvedValue({available:true,protocol:1,platforms:['kick','youtube','tiktok']});
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    });
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    }));
    await act(async()=>{await result.current.handleConnect();});
    expect(connectYouTubeChat).toHaveBeenCalledTimes(1);
    expect(connectYouTubeChat.mock.calls[0][0]).toMatchObject({videoId:'abc123xyz00',apiKey:'youtube-key'});
    expect(connectChatbusRelay).not.toHaveBeenCalled();
    expect(connectTwitchChat).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(true);
    unmount();
  });


  it('uses the local Chatbus OAuth access token when no API key is configured', async () => {
    vi.stubEnv('VITE_YOUTUBE_API_KEY','');
    getYouTubeLocalAccessToken.mockResolvedValue('oauth-access');
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    });
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    }));
    await act(async()=>{await result.current.handleConnect();});
    expect(connectYouTubeChat.mock.calls[0][0]).toMatchObject({videoId:'abc123xyz00',accessToken:'oauth-access'});
    expect(connectYouTubeChat.mock.calls[0][0].apiKey).toBeUndefined();
    unmount();
  });

  it.each([
    ['youtube','AbCdEfGhI12','AbCdEfGhI12'],
    ['tiktok','@Ink.Paper','ink.paper'],
  ] as const)('selects the local %s relay without browser credentials',async(platform,channel,target)=>{
    vi.stubEnv('VITE_YOUTUBE_API_KEY','');
    getLocalChatbusRelayStatus.mockResolvedValue({available:true,protocol:1,platforms:['kick','youtube','tiktok']});
    const settings={...DEFAULT_SETTINGS,platform,channel,youtubeVideoId:channel};
    useSettingsStore.getState().actions.replaceSettings(settings);
    const {result,unmount}=renderHook(()=>useSketchyChat(settings));
    try {
      await act(async()=>{await result.current.handleConnect();});
      expect(connectChatbusRelay).toHaveBeenCalledWith(expect.objectContaining({platform,target}));
      expect(connectYouTubeChat).not.toHaveBeenCalled();
      expect(connectTwitchChat).not.toHaveBeenCalled();
      expect(result.current.connected).toBe(true);
      await act(async()=>{await result.current.handleDisconnect();});
      expect(eventSubClose).toHaveBeenCalled();
    } finally {unmount();}
  });

  it('reports a clear error when YouTube has neither local OAuth nor an API key', async () => {
    vi.stubEnv('VITE_YOUTUBE_API_KEY','');
    useSettingsStore.getState().actions.replaceSettings({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    });
    const {result,unmount}=renderHook(()=>useSketchyChat({
      ...DEFAULT_SETTINGS, platform:'youtube', youtubeVideoId:'abc123xyz00',
    }));
    await act(async()=>{await result.current.handleConnect();});
    expect(connectYouTubeChat).not.toHaveBeenCalled();
    expect(result.current.connectionState).toBe('error');
    expect(result.current.connectionError).toContain('Sign in to YouTube');
    unmount();
  });

});

describe('local Streamer.bot selection',()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    vi.stubEnv('VITE_TWITCH_ACCESS_TOKEN','test-token');
    vi.stubEnv('VITE_YOUTUBE_API_KEY','');
    vi.stubGlobal('requestAnimationFrame',(callback:FrameRequestCallback)=>setTimeout(callback,0));
    vi.stubGlobal('cancelAnimationFrame',clearTimeout);
    getViewerBadges.mockResolvedValue([]);
    getYouTubeLocalAccessToken.mockResolvedValue(null);
    connectSevenTvLive.mockResolvedValue({close:sevenTvClose,candidates:()=>[],personalEmotes:()=>({})});
    resolveTwitchUserId.mockResolvedValue('1234');
    connectChatbusRelay.mockImplementation(options=>{options.onStateChange('connected');return Promise.resolve({close:eventSubClose});});
  });
  afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();useSettingsStore.getState().actions.replaceSettings({...DEFAULT_SETTINGS});});
  it.each([
    ['twitch','streamer','streamer'],
    ['youtube','AbCdEfGhI12','AbCdEfGhI12'],
  ] as const)('uses the exact advertised %s room without a second provider transport',async(platform,target,selected)=>{
    getLocalChatbusRelayStatus.mockResolvedValue({available:true,protocol:1,platforms:['kick',platform],streamerbotRoom:{platform,target}});
    const settings={...DEFAULT_SETTINGS,platform,channel:selected,youtubeVideoId:selected};
    useSettingsStore.getState().actions.replaceSettings(settings);
    const {result,unmount}=renderHook(()=>useSketchyChat(settings));
    try{
      await act(async()=>{await result.current.handleConnect();});
      expect(connectChatbusRelay).toHaveBeenCalledOnce();
      expect(connectChatbusRelay.mock.calls[0][0]).toMatchObject({platform,target});
      expect(connectTwitchChat).not.toHaveBeenCalled();
      expect(connectYouTubeChat).not.toHaveBeenCalled();
      expect(getYouTubeLocalAccessToken).not.toHaveBeenCalled();
      const emit=connectChatbusRelay.mock.calls[0][0].onEvent;
      await act(async()=>{await emit({type:'message',platform,origin:'live',timestamp:17,message:{id:'relay-one',platform,channelName:selected,user:{platform,id:'42',username:'viewer'},text:'hi from relay',fragments:[{type:'text',text:'hi from relay'}],timestamp:17}});});
      expect(result.current.messages.map(m=>m.id)).toEqual(['relay-one']);
      expect(result.current.connected).toBe(true);
    }finally{unmount();}
    expect(eventSubClose).toHaveBeenCalled();
  });
  it('does not select the configured YouTube relay for a different video',async()=>{
    getLocalChatbusRelayStatus.mockResolvedValue({available:true,protocol:1,platforms:['kick','youtube'],streamerbotRoom:{platform:'youtube',target:'AbCdEfGhI12'}});
    vi.stubEnv('VITE_YOUTUBE_API_KEY','fixture-key');
    const settings={...DEFAULT_SETTINGS,platform:'youtube' as const,youtubeVideoId:'abcdefghI12'};
    useSettingsStore.getState().actions.replaceSettings(settings);
    const {result,unmount}=renderHook(()=>useSketchyChat(settings));
    try{
      await act(async()=>{await result.current.handleConnect();});
      expect(connectChatbusRelay).not.toHaveBeenCalled();
      expect(connectYouTubeChat).toHaveBeenCalledWith(expect.objectContaining({videoId:'abcdefghI12'}));
    }finally{unmount();}
  });
});
