// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {resolveSketchyRelayConnection,SKETCHY_RELAY_PLATFORMS} from './chatbus-relay-vite';

describe('Sketchy local Chatbus relay policy',()=>{
  it('keeps Kick provider details server-side and seeds bounded recent history',()=>{
    expect(SKETCHY_RELAY_PLATFORMS).toEqual(['kick']);
    expect(resolveSketchyRelayConnection({platform:'kick',target:' NickWhite '})).toEqual({
      platform:'kick',
      options:{channel:'NickWhite',emitInitialHistory:true,initialHistoryLimit:20},
    });
  });

  it('rejects platforms that still use their existing Sketchy transport path',()=>{
    expect(()=>resolveSketchyRelayConnection({platform:'twitch',target:'demo'})).toThrow(/not enabled/i);
    expect(()=>resolveSketchyRelayConnection({platform:'youtube',target:'abc'})).toThrow(/not enabled/i);
  });
});
