import {describe,expect,it} from 'vitest';
import {findDanmakuLane} from './danmakuLayout';

describe('danmaku lane admission',()=>{
  it('fits varied message heights without overlap or clipping',()=>{
    expect(findDanmakuLane(300,100,10,[{top:0,height:120}])).toBe(130);
    expect(findDanmakuLane(300,170,10,[{top:0,height:120}])).toBe(130);
    expect(findDanmakuLane(300,171,10,[{top:0,height:120}])).toBeNull();
    expect(findDanmakuLane(300,70,10,[{top:90,height:90},{top:240,height:60}])).toBe(0);
    expect(findDanmakuLane(90,100,10,[])).toBeNull();
  });
  it('can reuse a lane once the previous message clears its entrance',()=>{
    expect(findDanmakuLane(300,100,10,[{top:0,height:100},{top:110,height:100}])).toBeNull();
    expect(findDanmakuLane(300,100,10,[{top:110,height:100}])).toBe(0);
  });
});

import {afterEach,vi} from 'vitest';
import {startDanmaku} from './danmakuLayout';

describe('danmaku viewport clock',()=>{
  afterEach(()=>{document.body.replaceChildren();vi.unstubAllGlobals();});
  function fixture(reduced=false){
    const frames=new Map<number,FrameRequestCallback>();
    let serial=0;
    vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{frames.set(++serial,cb);return serial;});
    vi.stubGlobal('cancelAnimationFrame',(id:number)=>{frames.delete(id);});
    vi.stubGlobal('matchMedia',()=>({matches:reduced}));
    const board=document.createElement('div');board.className='chat-message-viewport';
    Object.defineProperty(board,'clientWidth',{value:300});
    Object.defineProperty(board,'clientHeight',{value:100});
    document.body.append(board);
    const tick=(time:number)=>{const current=[...frames.values()];frames.clear();current.forEach(cb=>{cb(time);});};
    const add=(onEnter?:()=>void,onExit?:()=>void)=>{
      const node=document.createElement('div');board.append(node);
      Object.defineProperty(node,'offsetWidth',{value:100});
      Object.defineProperty(node,'offsetHeight',{value:70});
      const expire=vi.fn();const stop=startDanmaku(node,1,expire,{onEnter,onExit});
      return {node,expire,stop};
    };
    return {frames,tick,add};
  }
  it('queues a burst, releases a lane after clearance, and expires beyond the real viewport',()=>{
    const {tick,add,frames}=fixture();
    const first=add(),second=add();
    expect(frames.size).toBe(1);
    tick(0);
    expect(first.node.dataset.danmakuState).toBe('flying');
    expect(second.node.dataset.danmakuState).toBe('waiting');
    tick(1000);expect(second.node.dataset.danmakuState).toBe('waiting');
    tick(2000);expect(second.node.dataset.danmakuState).toBe('flying');
    expect(first.node.style.getPropertyValue('--danmaku-x')).toBe('180px');
    expect(second.node.style.getPropertyValue('--danmaku-x')).toBe('300px');
    tick(7000);expect(first.expire).toHaveBeenCalledOnce();
    expect(second.expire).not.toHaveBeenCalled();
    first.stop();second.stop();expect(frames.size).toBe(0);
  });
  it('starts visual effects only when entering the visible viewport and approaching departure',()=>{
    const {tick,add}=fixture();
    const enter=vi.fn(),exit=vi.fn();
    const first=add(enter,exit),second=add(vi.fn(),vi.fn());
    tick(0);expect(enter).not.toHaveBeenCalled();
    tick(500);expect(enter).toHaveBeenCalledOnce();expect(exit).not.toHaveBeenCalled();
    tick(5000);expect(exit).toHaveBeenCalledOnce();
    tick(5500);expect(enter).toHaveBeenCalledOnce();expect(exit).toHaveBeenCalledOnce();
    first.stop();second.stop();
  });
  it('holds reduced-motion messages still and expires them without a travel animation',()=>{
    const {tick,add,frames}=fixture(true);
    const first=add(),second=add();
    tick(0);const x=first.node.style.getPropertyValue('--danmaku-x');
    tick(4000);expect(first.node.style.getPropertyValue('--danmaku-x')).toBe(x);
    expect(second.node.dataset.danmakuState).toBe('waiting');
    tick(9000);expect(first.expire).toHaveBeenCalledOnce();
    expect(second.node.dataset.danmakuState).toBe('flying');
    first.stop();second.stop();expect(frames.size).toBe(0);
  });
});
