import {describe,it,expect} from 'vitest';
import {resolveChatExitEdgeFade} from './chatExitEdgeFade';

describe('chat exit edge fade',()=>{
  it.each(['vertical','bubble','comic','flow'] as const)('fades the top for %s mode',(mode)=>{
    expect(resolveChatExitEdgeFade(mode,22)).toEqual({
      edge:'top',
      maskImage:'linear-gradient(to bottom, transparent 0%, #000 22%, #000 100%)',
    });
  });

  it('fades the left for horizontal mode',()=>{
    expect(resolveChatExitEdgeFade('horizontal',18)).toEqual({
      edge:'left',
      maskImage:'linear-gradient(to right, transparent 0%, #000 18%, #000 100%)',
    });
  });

  it('disables the mask for danmaku, zero, and clamps the supported range',()=>{
    expect(resolveChatExitEdgeFade('danmaku',20)).toEqual({edge:'none',maskImage:''});
    expect(resolveChatExitEdgeFade('vertical',0)).toEqual({edge:'none',maskImage:''});
    expect(resolveChatExitEdgeFade('vertical',99).maskImage).toContain('40%');
  });
});
