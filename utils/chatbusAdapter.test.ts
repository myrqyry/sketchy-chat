import { describe, expect, it } from 'vitest';
import type { ChatEvent, ChatMessage as ChatbusMessage } from '@myrqyry/chatbus';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import {
  chatbusMessageMutation,
  chatbusMessageTags,
  toSketchyChatMessage,
  toSketchyAnonymousTwitchMessage,
  toSketchySystemEvent,
} from './chatbusAdapter';

const messageFixture = (): ChatbusMessage => ({
  id: 'msg-1',
  platform: 'twitch',
  channelId: '42',
  channelName: 'streamer',
  user: {
    platform: 'twitch',
    id: '7',
    username: 'viewer',
    displayName: 'Viewer',
    color: '#abcdef',
    roles: ['moderator', 'subscriber'],
    badgeRefs: [
      { provider: 'twitch', id: 'moderator', version: '1' },
      { provider: 'twitch', id: 'subscriber', version: '12' },
    ],
  },
  text: 'hi Kappa!',
  fragments: [
    { type: 'text', text: 'hi ' },
    {
      type: 'emote',
      text: 'Kappa',
      emote: {
        id: '25',
        code: 'Kappa',
        url: 'https://example.com/kappa.png',
        zeroWidth: false,
        provider: 'twitch',
      },
      overlays: [],
      modifiers: [],
    },
    { type: 'text', text: '!' },
  ],
  timestamp: 1234,
});

describe('chatbusAdapter', () => {
  it('projects a normalized Chatbus message through the existing Sketchy parser', () => {
    const message = messageFixture();
    const tags = chatbusMessageTags(message);
    expect(tags.emotes).toEqual({ '25': ['3-7'] });
    expect(tags.badges).toEqual({ moderator: '1', subscriber: '12' });
    expect(tags.mod).toBe(true);
    expect(tags.subscriber).toBe(true);

    const sketchy = toSketchyChatMessage(message, DEFAULT_SETTINGS, {});
    expect(sketchy).toMatchObject({
      id: 'msg-1',
      username: 'Viewer',
      timestamp: 1234,
      platformUserId: '7',
      isMod: true,
      isSub: true,
    });
    expect(sketchy.parsedContent).toContainEqual(expect.objectContaining({
      type: 'emote',
      id: '25',
    }));
  });

  it('preserves provider reply context, source and traits without manufacturing missing data', () => {
    const message=messageFixture();
    message.reply={parentMessageId:'parent',parentDisplayName:'Ink',parentMessageBody:'Earlier message'};
    message.traits={firstMessage:true,highlighted:true,customRewardId:'reward-1'};
    message.source={channelId:'99',channelName:'other-channel',messageId:'original'};
    expect(toSketchyChatMessage(message,DEFAULT_SETTINGS,{})).toMatchObject({
      platform:'twitch',channelId:'42',channelName:'streamer',reply:message.reply,traits:message.traits,source:message.source,
    });
    expect(toSketchyChatMessage(messageFixture(),DEFAULT_SETTINGS,{}).reply).toBeUndefined();
  });

  it('uses the shared IRC normalizer for anonymous replies, first-chat metadata, personal emotes and native GIFs', () => {
    const line=String.raw`@id=anon-1;room-id=42;user-id=7;display-name=Viewer;first-msg=1;reply-parent-msg-id=p1;reply-parent-display-name=Ink;reply-parent-msg-body=Hi\sthere;source-room-id=99;gifs=9-11|gif-id|https://media.giphy.com/media/demo/giphy.gif :viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #streamer :PERSONAL GIF`;
    const personal={PERSONAL:{id:'p',code:'PERSONAL',url:'https://cdn.7tv.app/emote/p/2x.webp',provider:'7tv' as const,zeroWidth:false}};
    const result=toSketchyAnonymousTwitchMessage(line,'streamer',DEFAULT_SETTINGS,{}, {},()=>personal);
    expect(result).toMatchObject({id:'anon-1',platform:'twitch',channelId:'42',reply:{parentDisplayName:'Ink',parentMessageBody:'Hi there'},traits:{firstMessage:true},source:{channelId:'99'}});
    expect(result?.parsedContent).toContainEqual(expect.objectContaining({type:'emote',alt:'PERSONAL',src:personal.PERSONAL.url}));
    expect(result?.parsedContent).toContainEqual(expect.objectContaining({type:'emote',alt:'GIF',src:'https://media.giphy.com/media/demo/giphy.gif'}));
    expect(toSketchyAnonymousTwitchMessage(line,'different',DEFAULT_SETTINGS,{},{})).toBeNull();
  });

  it('does not treat arbitrary URLs as native media and retains literal text for unsafe media', () => {
    const message=messageFixture();
    message.fragments=[{type:'media',mediaType:'gif',text:'unsafe',url:'javascript:alert(1)'},{type:'text',text:' https://example.com/random.gif'}];
    const parsed=toSketchyChatMessage(message,DEFAULT_SETTINGS,{}).parsedContent;
    expect(parsed.some(node=>node.type==='emote')).toBe(false);
  });

  it('retains native Kick and YouTube badge references and normalized 7TV paint', () => {
    const message=messageFixture();
    message.platform='kick';message.user.platform='kick';
    message.user.badgeRefs=[{provider:'kick',id:'moderator'},{provider:'kick',id:'sub_gifter',version:'25'}];
    message.user.namePaint={id:'paint',provider:'7tv',layers:[{kind:'solid',color:0xff123456,opacity:0.7}]};
    const result=toSketchyChatMessage(message,DEFAULT_SETTINGS,{});
    expect(result.badgeRefs).toEqual(message.user.badgeRefs);
    expect(result.sevenTVPaint).toEqual({layers:[{color:'rgba(18, 52, 86, 1)',opacity:0.7}]});
    message.platform='youtube';message.user.platform='youtube';
    message.user.badgeRefs=[{provider:'youtube',id:'member'}];
    expect(toSketchyChatMessage(message,DEFAULT_SETTINGS,{}).badgeRefs).toEqual(message.user.badgeRefs);
  });

  it('keeps normalized third-party user badges for Sketchy rendering without duplicating native badges', () => {
    const message = messageFixture();
    message.user.badges = [
      { id: 'mod', provider: 'twitch', scope: 'native', images: [{ url: 'https://example.com/native.png' }] },
      { id: '7badge', provider: '7tv', scope: 'user', images: [{ url: 'https://example.com/seven.webp' }] },
    ];
    expect(toSketchyChatMessage(message, DEFAULT_SETTINGS, {}).cosmeticBadges)
      .toEqual([message.user.badges[1]]);
  });

  it('preserves sender-local emote fragments that are absent from the channel emote map', () => {
    const message = messageFixture();
    message.text = 'hi PERSONAL';
    message.fragments = [
      { type: 'text', text: 'hi ' },
      {
        type: 'emote',
        text: 'PERSONAL',
        emote: {
          id: 'personal-1',
          code: 'PERSONAL',
          url: 'https://example.com/personal.webp',
          zeroWidth: false,
          provider: '7tv',
        },
        overlays: [],
        modifiers: [],
      },
    ];

    const sketchy = toSketchyChatMessage(message, DEFAULT_SETTINGS, {});
    expect(sketchy.parsedContent).toContainEqual(expect.objectContaining({
      type: 'emote',
      src: 'https://example.com/personal.webp',
      alt: 'PERSONAL',
    }));
  });

  it('preserves a Twitch base emote with multiple 7TV overlays and hidden FFZ modifiers', () => {
    const message = messageFixture();
    const base = (message.fragments[1] as Extract<ChatbusMessage['fragments'][number], { type: 'emote' }>).emote;
    const overlay = {
      id: 'seven-1', code: 'Hat', url: 'https://example.com/hat.webp',
      provider: '7tv' as const, zeroWidth: true, modifier: 'overlay' as const,
    };
    const hidden = {
      id: 'ffz-1', code: 'Effect', url: 'https://example.com/effect.webp',
      provider: 'ffz' as const, zeroWidth: false, modifier: 'hidden' as const,
    };
    message.text = 'Kappa Hat Effect!';
    message.fragments = [
      { type: 'emote', text: 'Kappa', emote: base, overlays: [overlay, { ...overlay, id: 'seven-2', code: 'Eyes' }], modifiers: [hidden] },
      { type: 'text', text: '!' },
    ];
    const parsed = toSketchyChatMessage(message, DEFAULT_SETTINGS, {}).parsedContent;
    expect(parsed).toEqual([
      { type: 'emote', src: base.url, alt: 'Kappa', id: '25', annotation: undefined,
        overlays: [
          { src: overlay.url, alt: 'Hat' },
          { src: overlay.url, alt: 'Eyes' },
        ], modifiers: ['Effect'] },
      { type: 'text', content: '!', annotation: undefined },
    ]);
    expect(parsed.some(node => node.type === 'emote' && node.src === hidden.url)).toBe(false);
  });

  it('retains real FFZ bitset effects from the published Chatbus raw payload until the pin upgrades', () => {
    const msg = messageFixture();
    msg.text = 'Kappa ffzHyper';
    msg.fragments = [{
      type: 'emote', text: 'Kappa', emote: {
        id: '25', code: 'Kappa', provider: 'twitch', zeroWidth: false,
        url: 'https://example.com/kappa.png',
      },
      overlays: [], modifiers: [{
        id: 'hyper', code: 'ffzHyper', provider: 'ffz', modifier: 'hidden', zeroWidth: false,
        url: 'https://example.com/hyper.png', raw: { modifier: true, modifier_flags: 12289 },
      }],
    }];
    const parsed = toSketchyChatMessage(msg, DEFAULT_SETTINGS, {}).parsedContent;
    expect(parsed).toEqual([expect.objectContaining({
      type: 'emote', ffzEffects: 12288, modifiers: ['ffzHyper'],
    })]);
  });

  it('renders a lone FFZ modifier as its ordinary emote while dropping effect flags', () => {
    const message = messageFixture();
    message.text = 'Effect hi';
    message.fragments = [
      { type: 'modifier', text: 'Effect', emote: {
        id: 'ffz-1', code: 'Effect', url: 'https://example.com/effect.webp',
        provider: 'ffz', modifier: 'hidden', zeroWidth: false,
      } },
      { type: 'text', text: ' hi' },
    ];
    expect(toSketchyChatMessage(message, DEFAULT_SETTINGS, {}).parsedContent)
      .toEqual([
        { type: 'emote', src: 'https://example.com/effect.webp', alt: 'Effect',
          id: 'ffz-1', annotation: undefined },
        { type: 'space', count: 1 },
        { type: 'text', content: 'hi', annotation: undefined },
      ]);
  });

  it('applies BetterTTV prefixes across normalized text and emote fragments', () => {
    const msg = messageFixture();
    msg.text = 'wow h! w! LUL';
    msg.fragments = [
      { type: 'text', text: 'wow h! w! ' },
      { type: 'emote', text: 'LUL', emote: {
        id: 'bttv-42', code: 'LUL', provider: 'bttv', zeroWidth: false,
        url: 'https://example.com/lul.webp',
      }, overlays: [], modifiers: [] },
    ];
    expect(toSketchyChatMessage(msg, DEFAULT_SETTINGS, {}).parsedContent).toEqual([
      { type: 'text', content: 'wow', annotation: undefined },
      { type: 'space', count: 1 },
      { type: 'emote', src: 'https://example.com/lul.webp', alt: 'LUL', id: 'bttv-42',
        annotation: undefined, provider: 'bttv', bttvEffects: 10 },
    ]);
  });

  it('maps EventSub resubs and community gifts into existing alert data', () => {
    const resub: ChatEvent = {
      type: 'subscription',
      platform: 'twitch',
      timestamp: 1,
      user: { platform: 'twitch', username: 'viewer', displayName: 'Viewer' },
      data: {
        kind: 'chat-notification',
        noticeType: 'resub',
        systemMessage: 'Viewer subscribed for 8 months!',
        event: { resub: { cumulative_months: 8, streak_months: 4 } },
      },
    };
    expect(toSketchySystemEvent(resub, 'alert-1')).toEqual({
      id: 'alert-1',
      type: 'resub',
      user: 'Viewer',
      message: 'Viewer subscribed for 8 months!',
      count: 4,
      streakMonths: 4,
    });

    const gift: ChatEvent = {
      type: 'gift-subscription',
      platform: 'twitch',
      timestamp: 1,
      user: { platform: 'twitch', username: 'gifter', displayName: 'Gifter' },
      data: {
        kind: 'chat-notification',
        noticeType: 'community_sub_gift',
        event: { community_sub_gift: { total: 5 } },
      },
    };
    expect(toSketchySystemEvent(gift, 'alert-2')).toMatchObject({
      type: 'submysterygift',
      user: 'Gifter',
      count: 5,
    });

    const giftChild: ChatEvent = {
      type: 'gift-subscription',
      platform: 'twitch',
      timestamp: 2,
      user: { platform: 'twitch', username: 'gifter', displayName: 'Gifter' },
      data: {
        kind: 'chat-notification',
        noticeType: 'sub_gift',
        event: {
          sub_gift: {
            community_gift_id: 'community-123',
            recipient_user_name: 'Recipient',
          },
        },
      },
    };
    expect(toSketchySystemEvent(giftChild, 'alert-3')).toBeNull();
    const directGift: ChatEvent = {
      ...giftChild,
      data: {kind:'chat-notification', noticeType:'sub_gift', event:{sub_gift:{recipient_user_name:'Recipient'}}},
    };
    expect(toSketchySystemEvent(directGift, 'alert-4')).toMatchObject({
      type:'subgift', user:'Recipient', recipient:'Recipient', gifter:'Gifter', count:1,
    });
  });

  it('removes the banned or timed-out viewer from the Chatbus target identity, not only data fields', () => {
    const affectedUser = { platform: 'twitch' as const, id: '7', username: 'viewer', displayName: 'Viewer' };

    expect(chatbusMessageMutation({
      type: 'user-ban',
      platform: 'twitch',
      timestamp: 1,
      user: affectedUser,
      data: { reason: 'spam', moderatorUserId: '10', moderatorUsername: 'mod' },
    })).toEqual({ type: 'clear-user', userId: '7', username: 'viewer' });

    expect(chatbusMessageMutation({
      type: 'user-timeout',
      platform: 'twitch',
      timestamp: 2,
      user: affectedUser,
      data: { reason: 'spam', endsAt: '2026-10-15T21:00:00Z' },
    })).toEqual({ type: 'clear-user', userId: '7', username: 'viewer' });

    // Explicit target data takes precedence when supplied by an upstream source.
    expect(chatbusMessageMutation({
      type: 'user-ban',
      platform: 'twitch',
      timestamp: 3,
      user: affectedUser,
      data: { targetUserId: '8', targetUsername: 'other' },
    })).toEqual({ type: 'clear-user', userId: '8', username: 'other' });

    // Without any identified target, removing messages would be guesswork.
    expect(chatbusMessageMutation({
      type: 'user-ban',
      platform: 'twitch',
      timestamp: 4,
      data: { moderatorUserId: '10' },
    })).toBeNull();
  });

  it('maps Chatbus moderation events without leaking transport details into the renderer', () => {
    expect(chatbusMessageMutation({
      type: 'message-delete',
      platform: 'twitch',
      timestamp: 1,
      data: { messageId: 'msg-1' },
    })).toEqual({ type: 'delete-message', messageId: 'msg-1' });

    expect(chatbusMessageMutation({
      type: 'system',
      platform: 'twitch',
      timestamp: 1,
      data: { kind: 'chat-clear-user', targetUserId: '7', targetUsername: 'viewer' },
    })).toEqual({ type: 'clear-user', userId: '7', username: 'viewer' });
  });
});
