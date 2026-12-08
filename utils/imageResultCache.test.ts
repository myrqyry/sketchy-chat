import { describe, expect, it } from 'vitest';
import { createImageResultCache, estimateImageResultBytes } from './imageResultCache';

describe('weighted image result cache', () => {
  it('counts shared first-frame strings once and includes the other animation frames', () => {
    const first = 'x'.repeat(100);
    const second = 'y'.repeat(200);
    expect(estimateImageResultBytes({ dataUrl: first, frames: [first, second] })).toBeLessThan(850);
    expect(estimateImageResultBytes({ dataUrl: first, frames: [first, second] })).toBeGreaterThanOrEqual(600);
  });

  it('accounts for every atlas page and timeline tile without double-counting the first page',()=>{
    const first='x'.repeat(100),second='y'.repeat(200);
    const result={dataUrl:first,atlas:{pages:[{dataUrl:first,width:100,height:50},{dataUrl:second,width:50,height:50}],
      frames:[{page:0,x:2,y:2,width:40,height:40},{page:1,x:2,y:2,width:40,height:40}]},frameDurations:[20,30]};
    expect(estimateImageResultBytes(result)).toBe(64+600+16+80);
  });

  it('retains recently used small results and evicts by actual payload weight', async () => {
    const cache = createImageResultCache(100, 1000);
    const a = Promise.resolve({ dataUrl: 'a'.repeat(100) });
    const b = Promise.resolve({ dataUrl: 'b'.repeat(100) });
    const c = Promise.resolve({ dataUrl: 'c'.repeat(300) });
    cache.set('a', a);
    cache.set('b', b);
    await Promise.all([a, b]);
    expect(cache.get('a')).toBe(a);
    cache.set('c', c);
    await c;
    expect(cache.get('a')).toBe(a);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(c);
  });

  it('coalesces pending work and does not retain a result larger than the whole budget', async () => {
    const cache = createImageResultCache(1, 1000);
    let finish!: (value: { dataUrl: string }) => void;
    const pending = new Promise<{ dataUrl: string }>(resolve => { finish = resolve; });
    cache.set('pending', pending);
    cache.set('other', Promise.resolve({ dataUrl: 'small' }));
    expect(cache.get('pending')).toBe(pending);
    finish({ dataUrl: 'x'.repeat(2000) });
    await pending;
    expect(cache.get('pending')).toBeUndefined();
    expect(cache.get('other')).toBeDefined();
  });
});
