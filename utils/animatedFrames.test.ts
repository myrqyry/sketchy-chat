import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeAnimatedFrames, streamAnimatedFrames, streamAnimatedPixels, MAX_ANIMATION_BYTES } from './animatedFrames';

describe('ScribblyV animated frame decoding', () => {
  afterEach(() => vi.restoreAllMocks());

  it('preserves gifuct-js millisecond delays in the fallback instead of multiplying by ten', async () => {
    // Tiny four-frame transparent GIF: native delays 80, 160, 120, 200ms.
    const fixture = readFileSync(resolve('test/fixtures/animated-timing.gif'));
    vi.stubGlobal('ImageDecoder', undefined);
    vi.stubGlobal('ImageData', class {
      constructor(public data: Uint8ClampedArray, public width: number, public height: number) {}
    });
    let serial=0;
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockImplementation(() => ({
      clearRect: vi.fn(), drawImage: vi.fn(), putImageData: vi.fn(),
      getImageData: () => ({data:new Uint8ClampedArray(36*24*4), width:36,height:24}),
    }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=>'data:image/png;base64,'+String(++serial));
    try {
      const result = await decodeAnimatedFrames(
        fixture.buffer.slice(fixture.byteOffset,fixture.byteOffset+fixture.byteLength),
        'image/gif',36,
      );
      expect(result.frames).toHaveLength(4);
      expect(result.frames.map(frame=>frame.delayMs)).toEqual([80,160,120,200]);
      expect(result.width).toBe(36);
      expect(result.height).toBe(24);
    } finally { vi.unstubAllGlobals(); }
  });

  it('yields each composed frame before decoding the next and closes on early cancellation', async () => {
    const requested:number[]=[];
    const close=vi.fn();
    vi.stubGlobal('ImageDecoder',class {
      tracks={ready:Promise.resolve(),selectedTrack:{frameCount:492}};
      decode({frameIndex}:{frameIndex:number}){
        requested.push(frameIndex);
        return Promise.resolve({image:{displayWidth:32,displayHeight:32,duration:30000,close:vi.fn()}});
      }
      close=close;
    });
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockImplementation(() => ({
      clearRect:vi.fn(),drawImage:vi.fn(),
    }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=> 'data:image/png;base64,'+String(requested.length));
    try {
      const stream=streamAnimatedFrames(new ArrayBuffer(1024),'image/webp',32);
      const first=await stream.next();
      expect(first.value).toMatchObject({index:0,frameCount:492,delayMs:30,dataUrl:'data:image/png;base64,1'});
      expect(requested).toEqual([0]);
      const second=await stream.next();
      expect(second.value).toMatchObject({index:1,delayMs:30});
      expect(requested).toEqual([0,1]);
      await stream.return(undefined);
      expect(close).toHaveBeenCalledOnce();
    } finally {vi.unstubAllGlobals();}
  });

  it('streams independent raw pixel snapshots without encoding a source PNG',async()=>{
    const close=vi.fn();
    vi.stubGlobal('ImageDecoder',class {
      tracks={ready:Promise.resolve(),selectedTrack:{frameCount:2}};
      decode(){return Promise.resolve({image:{displayWidth:32,displayHeight:32,duration:30000,close:vi.fn()}});}
      close=close;
    });
    let serial=0;
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockReturnValue({
      clearRect:vi.fn(),drawImage:vi.fn(),
      getImageData:()=>({data:new Uint8ClampedArray(32*32*4).fill(++serial),width:32,height:32}),
    } as unknown as CanvasRenderingContext2D);
    const encode=vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=>{throw new Error('Source PNG forbidden');});
    try{
      const stream=streamAnimatedPixels(new ArrayBuffer(64),'image/webp',32);
      const first=await stream.next(),second=await stream.next();
      expect(first.value).toMatchObject({index:0,delayMs:30,pixels:{width:32,height:32}});
      if(!first.value||!second.value)throw new Error('Missing pixels');
      expect(first.value.pixels.data[0]).toBe(1);
      expect(second.value.pixels.data[0]).toBe(2);
      expect(encode).not.toHaveBeenCalled();
      await stream.return(undefined);
      expect(close).toHaveBeenCalledOnce();
    }finally{vi.unstubAllGlobals();}
  });

  it('restarts a failed WebCodecs GIF sequence from zero using the disposal-aware fallback', async () => {
    const fixture=readFileSync(resolve('test/fixtures/animated-timing.gif'));
    const close=vi.fn();
    vi.stubGlobal('ImageDecoder',class {
      tracks={ready:Promise.resolve(),selectedTrack:{frameCount:4}};
      decode({frameIndex}:{frameIndex:number}){
        if (frameIndex>0) return Promise.reject(new Error('Decoder interrupted'));
        return Promise.resolve({image:{displayWidth:36,displayHeight:24,duration:99000,close:vi.fn()}});
      }
      close=close;
    });
    vi.stubGlobal('ImageData',class {
      constructor(public data:Uint8ClampedArray,public width:number,public height:number){}
    });
    let serial=0;
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockImplementation(()=>({
      clearRect:vi.fn(),drawImage:vi.fn(),putImageData:vi.fn(),
      getImageData:()=>({data:new Uint8ClampedArray(36*24*4),width:36,height:24}),
    }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=> 'data:image/png;base64,'+String(++serial));
    try{
      const result=await decodeAnimatedFrames(fixture.buffer.slice(fixture.byteOffset,fixture.byteOffset+fixture.byteLength),'image/gif',36);
      expect(result.frames.map(frame=>frame.delayMs)).toEqual([80,160,120,200]);
      expect(result.frames.map(frame=>frame.dataUrl)).toEqual([2,3,4,5].map(i=>'data:image/png;base64,'+String(i)));
      expect(close).toHaveBeenCalledOnce();
    }finally{vi.unstubAllGlobals();}
  });

  it('decodes all 492 source frames of a long animation with their timing', async () => {
    const requested:number[]=[];
    vi.stubGlobal('ImageDecoder',class {
      tracks={ready:Promise.resolve(),selectedTrack:{frameCount:492}};
      decode({frameIndex}:{frameIndex:number}){
        requested.push(frameIndex);
        return Promise.resolve({image:{displayWidth:32,displayHeight:32,duration:20000,close:vi.fn()}});
      }
      close=vi.fn();
    });
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockImplementation(() => ({
      clearRect:vi.fn(),drawImage:vi.fn(),
    }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=> 'data:image/png;base64,'+String(requested.length));
    try {
      const decoded=await decodeAnimatedFrames(new ArrayBuffer(1024),'image/webp',32);
      expect(decoded.frames).toHaveLength(492);
      expect(requested).toEqual(Array.from({length:492},(_,i)=>i));
      expect(decoded.frames.reduce((sum,frame)=>sum+frame.delayMs,0)).toBe(9840);
    } finally {vi.unstubAllGlobals();}
  });
  it('keeps all ten source frames rather than dropping alternate frames',async()=>{
    const requested:number[]=[];
    vi.stubGlobal('ImageDecoder',class {
      tracks={ready:Promise.resolve(),selectedTrack:{frameCount:10}};
      decode({frameIndex}:{frameIndex:number}){
        requested.push(frameIndex);
        return Promise.resolve({image:{displayWidth:32,displayHeight:32,duration:20000,close:vi.fn()}});
      }
      close=vi.fn();
    });
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockImplementation(() => ({
      clearRect:vi.fn(),drawImage:vi.fn(),
    }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockImplementation(()=> 'data:image/png;base64,'+String(requested.length));
    try{
      const result=await decodeAnimatedFrames(new ArrayBuffer(32),'image/webp',32);
      expect(requested).toEqual(Array.from({length:10},(_,i)=>i));
      expect(result.frames.map(f=>f.delayMs)).toEqual(Array<number>(10).fill(20));
    }finally{vi.unstubAllGlobals();}
  });

  it('rejects decompression work beyond the byte budget before creating canvases', async () => {
    await expect(decodeAnimatedFrames(new ArrayBuffer(MAX_ANIMATION_BYTES+1),'image/gif',32))
      .rejects.toThrow(/byte limit/);
  });
});
