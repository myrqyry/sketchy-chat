// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {resolveSketchyRelayConnection,SKETCHY_RELAY_PLATFORMS} from './chatbus-relay-vite';

describe('Sketchy local Chatbus relay policy',()=>{
  it('keeps Kick provider details server-side and seeds bounded recent history',()=>{
    expect(SKETCHY_RELAY_PLATFORMS).toEqual(['kick','youtube','tiktok']);
    expect(resolveSketchyRelayConnection({platform:'kick',target:' NickWhite '})).toEqual({
      platform:'kick',
      options:{channel:'NickWhite',emitInitialHistory:true,initialHistoryLimit:20},
    });
  });

  it('resolves public YouTube and TikTok through the shared Node room resolver',()=>{
    expect(resolveSketchyRelayConnection({platform:'youtube',target:'AbCdEfGhI12'})).toEqual({platform:'youtube',transport:'innertube',options:{liveId:'AbCdEfGhI12'}});
    expect(resolveSketchyRelayConnection({platform:'tiktok',target:'https://www.tiktok.com/@Ink.Paper/live'})).toMatchObject({platform:'tiktok',options:{channel:'ink.paper'}});
    expect(()=>resolveSketchyRelayConnection({platform:'tiktok',target:'https://evil.example/@ink/live'})).toThrow();
  });
  it('rejects platforms that still use their existing Sketchy transport path',()=>{
    expect(()=>resolveSketchyRelayConnection({platform:'twitch',target:'demo'})).toThrow(/not enabled/i);
    expect(()=>resolveSketchyRelayConnection({platform:'youtube',target:'abc'})).toThrow(/video ID/i);
  });
});
