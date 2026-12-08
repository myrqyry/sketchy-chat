import { describe, expect, it } from 'vitest';
import { posterizeEmotePixels } from './sketchyPalette';

describe('bounded emote palette', () => {
  it('reduces a gradient into a small stable palette without erasing transparency', () => {
    const input = new Uint8ClampedArray(32 * 8 * 4);
    for (let i = 0; i < 32 * 8; i++) {
      input[4*i] = (i * 17) % 256;
      input[4*i+1] = (i * 31) % 256;
      input[4*i+2] = (i * 43) % 256;
      input[4*i+3] = i % 5 === 0 ? 0 : 205;
    }
    const before = input.slice();
    const a = posterizeEmotePixels(input, 32, 8, 8);
    const b = posterizeEmotePixels(input, 32, 8, 8);
    expect(a).toEqual(b);
    expect(input).toEqual(before);
    expect(new Set(Array.from({length:256},(_,i)=>
      Array.from(a.slice(4*i,4*i+3)).join(',')
    ).filter((_,i)=>a[i*4+3]>0)).size).toBeLessThanOrEqual(8);
    for(let i=0;i<256;i++) expect(a[i*4+3]).toBe(input[i*4+3]);
    expect(a).not.toEqual(input);
  });

  it('retains sharp opaque facial marks in simple two-color sprites', () => {
    const pixels=new Uint8ClampedArray(16 * 16 * 4);
    for(let i=0;i<256;i++){
      pixels.set([235,186,144,255],4*i);
    }
    pixels.set([20,23,27,255],4*(4*16+4));
    pixels.set([20,23,27,255],4*(4*16+11));
    const styled=posterizeEmotePixels(pixels,16,16,8);
    expect([...styled.slice(4*(4*16+4),4*(4*16+4)+4)]).toEqual([20,23,27,255]);
    expect([...styled.slice(0,4)]).toEqual([235,186,144,255]);
  });
});
