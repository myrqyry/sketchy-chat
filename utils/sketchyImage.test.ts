import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSketchyImage, fitSketchyDimensions } from './sketchyImage';
import { convertToSketchyDataResult } from './sketchyConverter';
import { decodeAnimatedFrames, streamAnimatedPixels, type StreamedPixelFrame } from './animatedFrames';
import { getEmoteProxyUrl } from './emoteSource';
import { loadFromOpfs } from './opfsStorage';

vi.mock('./emoteSource', () => ({
  getEmoteProxyUrl: vi.fn(()=>null),
  parseApprovedEmoteSource: vi.fn((url:string)=>new URL(url)),
}));
vi.mock('./opfsStorage', () => ({
  loadFromOpfs: vi.fn(() => Promise.resolve(null)),
  saveToOpfs: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('./animatedFrames', () => ({
  MAX_ANIMATION_BYTES: 2 * 1024 * 1024,
  streamAnimatedPixels: vi.fn(),
  decodeAnimatedFrames: vi.fn(() => Promise.resolve({
    frames: [{dataUrl:'data:image/png;base64,Zmlyc3Q=',delayMs:100},{dataUrl:'data:image/png;base64,c2Vjb25k',delayMs:180}],
    width:36,height:12,
  })),
}));
vi.mock('./inkAtlas',async(importOriginal)=>{
  const actual=await importOriginal<typeof import('./inkAtlas')>();
  return {...actual,createInkAtlasBuilder:()=>actual.createInkAtlasBuilder(
    drawings=>Promise.resolve('data:image/png;base64,'+drawings.map(drawing=>drawing.dataUrl.slice(-4)).join('|')),
  )};
});
vi.mock('./sketchyConverter', () => ({
  convertToSketchyDataResult: vi.fn(() => Promise.resolve({ dataUrl:'data:image/svg+xml;base64,c2tldGNo', width:72, height:24 })),
}));

function fixturePixels(label:string,width:number,height:number):ImageData{
  const data=new Uint8ClampedArray(width*height*4);
  for(let i=0;i<label.length;i++)data[i]=label.charCodeAt(i);
  return {data,width,height} as ImageData;
}
function sourceLabel(source:string|HTMLImageElement|ImageData):string{
  if(typeof source==='string')return source.split(',')[1]??source;
  if(!('data' in source))throw new Error('Expected raw frame pixels');
  const end=source.data.indexOf(0);
  return String.fromCharCode(...source.data.subarray(0,end<0?source.data.length:end));
}

async function* fixtureStream(bytes:ArrayBuffer,mime:'image/gif'|'image/webp',size:number):AsyncGenerator<StreamedPixelFrame,void>{
  const decoded=await decodeAnimatedFrames(bytes,mime,size);
  for (let index=0;index<decoded.frames.length;index++) {
    const frame=decoded.frames[index];
    yield {pixels:fixturePixels(sourceLabel(frame.dataUrl),decoded.width,decoded.height),delayMs:frame.delayMs,index,frameCount:decoded.frames.length,width:decoded.width,height:decoded.height};
  }
}
vi.mocked(streamAnimatedPixels).mockImplementation(fixtureStream);

const webpHeader = (animated:boolean): ArrayBuffer => {
  const bytes=new Uint8Array(30);
  for (const [offset,text] of [[0,'RIFF'],[8,'WEBP'],[12,'VP8X']] as const)
    for (let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);
  bytes[20]=animated?2:0;
  return bytes.buffer;
};

describe('sketchyImage', () => {
  it('recomputes traced artwork for different roughness and badge-outline choices', async () => {
    const url='https://cdn.frankerfacez.com/emote/cache-artwork.png';
    await getSketchyImage(url,{size:32,roughness:0.8});
    await getSketchyImage(url,{size:32,roughness:3.5});
    await getSketchyImage(url,{size:32,roughness:3.5,outlineRegions:false});
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(3);
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(1,url,expect.objectContaining({roughness:0.8}));
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(2,url,expect.objectContaining({roughness:3.5}));
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(3,url,expect.objectContaining({roughness:3.5,outlineRegions:false}));
  });

  it('uses independent cache entries when the fill weight changes',async()=>{
    const url='https://cdn.betterttv.net/emote/fillweight-cache/2x.png';
    await getSketchyImage(url,{size:32,fillWeight:0.5});
    await getSketchyImage(url,{size:32,fillWeight:2.6});
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(1,url,expect.objectContaining({fillWeight:0.5}));
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(2,url,expect.objectContaining({fillWeight:2.6}));
  });

  it('uses the same aspect-fitting geometry for wide badge and emote images', () => {
    expect(fitSketchyDimensions(120,40,18)).toEqual({width:18,height:6});
    expect(fitSketchyDimensions(20,100,30)).toEqual({width:6,height:30});
    expect(fitSketchyDimensions(32,32,20)).toEqual({width:20,height:20});
  });

  it('height-fits wide emotes while retaining the badge contain policy and width budget', () => {
    expect(fitSketchyDimensions(120,40,36,'height')).toEqual({width:108,height:36});
    expect(fitSketchyDimensions(120,40,36)).toEqual({width:36,height:12});
    expect(fitSketchyDimensions(1000,10,36,'height')).toEqual({width:512,height:5});
  });
  it('separates the height-fit cache from the original contain policy', async () => {
    const url='https://cdn.frankerfacez.com/emote/height-policy.png';
    await getSketchyImage(url,{size:36});
    await getSketchyImage(url,{size:36,sizeFit:'height'});
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
    expect(convertToSketchyDataResult).toHaveBeenLastCalledWith(url,expect.objectContaining({sizeFit:'height'}));
  });

  beforeEach(() => {
    class LoadedImage {
      naturalWidth=120; naturalHeight=40; width=120; height=40;
      onload: null | (()=>void)=null;
      onerror: null | (()=>void)=null;
      set src(_value: string) { queueMicrotask(()=>this.onload?.()); }
    }
    vi.stubGlobal('Image',LoadedImage);

    vi.mocked(convertToSketchyDataResult).mockReset().mockImplementation(source => Promise.resolve({
      dataUrl:'data:image/svg+xml;base64,'+sourceLabel(source),
      width:72, height:24,
    }));
    vi.mocked(decodeAnimatedFrames).mockClear();
    vi.mocked(streamAnimatedPixels).mockReset().mockImplementation(fixtureStream);
    vi.mocked(getEmoteProxyUrl).mockReset().mockReturnValue(null);
    vi.stubGlobal('fetch', vi.fn(()=>Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(webpHeader(false))})));
  });
  afterEach(()=>vi.unstubAllGlobals());

  it.each([
    ['FFZ','https://cdn.frankerfacez.com/emote/128054/2'],
    ['7TV','https://cdn.7tv.app/emote/01F6MG7F580006SZ7ZW5FMWKWE/2x.webp'],
    ['BTTV','https://cdn.betterttv.net/emote/a-unique-static-emote/2x.png'],
  ])('attempts vector sketch conversion of %s assets instead of silently skipping the provider',async(_,url) => {
    const result = await getSketchyImage(url,{size:36});
    expect(result.dataUrl).toMatch(/^data:image\/svg\+xml/);
    expect(result).toMatchObject({width:72,height:24});
    expect(convertToSketchyDataResult).toHaveBeenCalledWith(url,expect.objectContaining({size:36}));
  });

  it('bounds simultaneous cache-miss conversions and lets cache hits bypass the queue', async () => {
    let release: () => void = () => { throw new Error('Not initialized'); };
    const gate = new Promise<void>(resolve => { release = resolve; });
    let active = 0;
    let peak = 0;
    vi.mocked(convertToSketchyDataResult).mockImplementation(async () => {
      active++;
      peak = Math.max(peak, active);
      await gate;
      active--;
      return { dataUrl: 'data:image/svg+xml;base64,YnVyc3Q=', width: 32, height: 32 };
    });
    const urls = Array.from({length: 10}, (_, i) => 'https://example.com/burst-' + String(i) + '.png');
    const requests = urls.map(url => getSketchyImage(url));
    expect(getSketchyImage(urls[0])).toBe(requests[0]);
    try {
      await vi.waitFor(() => { expect(active).toBeGreaterThanOrEqual(4); });
      expect(active).toBe(4);
      vi.mocked(loadFromOpfs).mockResolvedValueOnce({ dataUrl: 'data:image/svg+xml,cached' });
      const cached = await getSketchyImage('https://example.com/burst-cached.png');
      expect(cached.dataUrl).toBe('data:image/svg+xml,cached');
      expect(active).toBe(4);
    } finally {
      release();
      await Promise.all(requests);
    }
    expect(peak).toBe(4);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(10);
  });

  it('converts animated 7TV WebP frames into timed lossless ink frames',async()=>{
    vi.stubGlobal('fetch', vi.fn(()=>Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(webpHeader(true))})));
    const url='https://cdn.7tv.app/emote/animated-unique/2x.webp';
    const result=await getSketchyImage(url,{size:36});
    expect(result.dataUrl).toMatch(/^data:image\/png/);
    expect(result.atlas?.pages).toHaveLength(1);
    expect(result.frames).toBeUndefined();
    expect(result.atlas?.frames).toHaveLength(2);
    expect(result.frameDurations).toEqual([100,180]);
    expect(decodeAnimatedFrames).toHaveBeenCalledWith(expect.any(ArrayBuffer),'image/webp',36);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
  });

  it('overlaps frame conversion in bounded chunks while retaining the ordered timeline',async()=>{
    const started:string[]=[];
    const completions:(()=>void)[]=[];
    vi.mocked(convertToSketchyDataResult).mockImplementation((source)=>{
      if(typeof source==='string'||!('data' in source))throw new Error('Expected raw pixels');
      const input=sourceLabel(source);
      started.push(input);
      return new Promise(resolve=>{completions.push(()=>{resolve({
        dataUrl:'data:image/svg+xml;base64,'+input.slice(-4),width:32,height:32,
      });});});
    });
    vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({
      frames:Array.from({length:5},(_,i)=>({dataUrl:'data:image/png;base64,src'+String(i),delayMs:20+i*10})),
      width:32,height:32,
    });
    const pending=getSketchyImage('https://cdn.betterttv.net/emote/chunk-order/2x.gif');
    try{
      await vi.waitFor(()=>{expect(started).toHaveLength(4);});
      completions.slice().reverse().forEach(complete=>{complete();});
      await vi.waitFor(()=>{expect(started).toHaveLength(5);});
      completions[4]();
      const result=await pending;
      expect(result.frameDurations).toEqual([20,30,40,50,60]);
      expect(result.atlas?.pages[0].dataUrl).toBe('data:image/png;base64,src0|src1|src2|src3|src4');
    }finally{
      completions.forEach(complete=>{complete();});
      vi.mocked(convertToSketchyDataResult).mockImplementation(()=>Promise.resolve({dataUrl:'data:image/svg+xml;base64,c2tldGNo',width:72,height:24}));
    }
  });

  it.each([[60,true,60,60],[61,true,60,31],[61,false,60,61],[17,true,16,9],[17,true,20,17]] as const)(
    'reduces %i frames only when enabled (%s) above threshold %i, retaining %i drawings',async(count,enabled,threshold,expected)=>{
      const frames=Array.from({length:count},(_,i)=>({dataUrl:'data:image/png;base64,frame'+String(i),delayMs:20+i}));
      vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({frames,width:36,height:36});
      const result=await getSketchyImage('https://cdn.betterttv.net/emote/halving-'+String(count)+'-'+String(enabled)+'-'+String(threshold)+'/2x.gif',
        {optimizeLongEmotes:enabled,emoteFrameThreshold:threshold});
      expect(result.atlas?.frames).toHaveLength(expected);
      expect(result.frameDurations?.reduce((sum,ms)=>sum+ms,0)).toBe(frames.reduce((sum,frame)=>sum+frame.delayMs,0));
      expect(convertToSketchyDataResult).toHaveBeenCalledTimes(expected);
      const reduced=expected!==count;
      expect(vi.mocked(convertToSketchyDataResult).mock.calls.map(call=>sourceLabel(call[0])))
        .toEqual(frames.filter((_,i)=>!reduced||i%2===0).map(frame=>sourceLabel(frame.dataUrl)));
      expect(result.frameDurations).toEqual(frames.filter((_,i)=>!reduced||i%2===0).map((frame,i)=>
        frame.delayMs+(reduced?(frames[i*2+1]?.delayMs??0):0)));
    });
  it('defaults to halving long animations and keeps full-frame cache results separate',async()=>{
    const url='https://cdn.betterttv.net/emote/default-half/2x.gif';
    const frames=Array.from({length:62},(_,i)=>({dataUrl:'data:image/png;base64,frame'+String(i),delayMs:100}));
    for(let i=0;i<3;i++)vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({frames,width:36,height:36});
    const reduced=await getSketchyImage(url);
    const full=await getSketchyImage(url,{optimizeLongEmotes:false});
    const threshold=await getSketchyImage(url,{emoteFrameThreshold:80});
    expect(reduced.atlas?.frames).toHaveLength(31);
    expect(full.atlas?.frames).toHaveLength(62);
    expect(threshold.atlas?.frames).toHaveLength(62);
    expect(reduced.frameDurations).toEqual(Array(31).fill(200));
  });

  it('does not add ink boil variants merely because two quick frame delays merge',async()=>{
    const frames=Array.from({length:18},(_,i)=>({dataUrl:'data:image/png;base64,frame'+String(i),delayMs:100}));
    vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({frames,width:36,height:36});
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/half-boil/2x.gif',
      {emoteFrameThreshold:16,boilFrames:3});
    expect(result.atlas?.frames).toHaveLength(9);
    expect(result.frameDurations).toEqual(Array(9).fill(200));
  });
  it('clears a pending retained frame on decoder restart',async()=>{
    const frame=(index:number,label:string):StreamedPixelFrame=>({index,frameCount:17,pixels:fixturePixels(label,32,32),delayMs:20,width:32,height:32});
    vi.mocked(streamAnimatedPixels).mockImplementationOnce(async function*(){
      yield frame(0,'old');
      await Promise.resolve();
      for(let i=0;i<17;i++)yield frame(i,'new'+String(i));
    });
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/half-restart/2x.gif',{emoteFrameThreshold:16});
    expect(result.atlas?.frames).toHaveLength(9);
    expect(result.frameDurations).toEqual([...Array<number>(8).fill(40),20]);
    expect(vi.mocked(convertToSketchyDataResult).mock.calls.map(call=>sourceLabel(call[0]))).toEqual(Array.from({length:9},(_,i)=>'new'+String(i*2)));
  });

  it('deduplicates identical raw pixels without merging distinct drawings or their timing',async()=>{
    vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({
      frames:[{dataUrl:'data:image/png;base64,same',delayMs:20},
        {dataUrl:'data:image/png;base64,same',delayMs:30},
        {dataUrl:'data:image/png;base64,diff',delayMs:40},
        {dataUrl:'data:image/png;base64,same',delayMs:50}],width:36,height:36,
    });
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/raw-reuse/2x.gif');
    expect(result.frameDurations).toEqual([20,30,40,50]);
    expect(result.atlas?.frames[0]).toEqual(result.atlas?.frames[1]);
    expect(result.atlas?.frames[0]).toEqual(result.atlas?.frames[3]);
    expect(result.atlas?.frames[0]).not.toEqual(result.atlas?.frames[2]);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
  });

  it('discards a decoder restart prefix before converting its replacement sequence',async()=>{
    const mk=(index:number,dataUrl:string,delayMs:number):StreamedPixelFrame=>
      ({index,frameCount:3,pixels:fixturePixels(sourceLabel(dataUrl),32,32),delayMs,width:32,height:32});
    vi.mocked(streamAnimatedPixels).mockImplementationOnce(async function*(){
      yield mk(0,'data:image/png;base64,old',100);
      await Promise.resolve();
      yield mk(0,'data:image/png;base64,new1',20);
      yield mk(1,'data:image/png;base64,new2',30);
      yield mk(2,'data:image/png;base64,new3',40);
    });
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/stream-restart/2x.gif');
    expect(result.frameDurations).toEqual([20,30,40]);
    expect(result.atlas?.frames).toHaveLength(3);
    expect(vi.mocked(convertToSketchyDataResult).mock.calls.map(call=>sourceLabel(call[0]))).toEqual(['new1','new2','new3']);
  });

  it('uses the same artwork settings for decoded frames', async () => {
    const result = await getSketchyImage('https://cdn.betterttv.net/emote/animation-policy/2x.gif');
    expect(result.atlas?.frames).toHaveLength(2);
    for (const call of vi.mocked(convertToSketchyDataResult).mock.calls) {
      expect(call[1]).toEqual(expect.objectContaining({seed:42,roughness:1.6,stroke:'transparent'}));
      expect(call[1]).not.toHaveProperty('detailRescue');
    }
  });

  it('keeps the same selected ink policy throughout an animation even when rescue exceeds the former 1 MiB threshold', async () => {
    const heavy = 'data:image/svg+xml;base64,' + 'a'.repeat(600_000);
    vi.mocked(convertToSketchyDataResult)
      .mockResolvedValueOnce({ dataUrl: heavy, width: 32, height: 32, usedDetailRescue: true })
      .mockResolvedValueOnce({ dataUrl: heavy+'b', width: 32, height: 32, usedDetailRescue: true });
    const result = await getSketchyImage('https://cdn.betterttv.net/emote/animation-budget/2x.gif',{vectorStyle:'noto'});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(result.frameDurations).toEqual([100,180]);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
    expect(result.atlas?.pages.every(page => page.dataUrl.startsWith('data:image/png'))).toBe(true);
  });

  it('retains every rendered frame even when SVG markup exceeds the former animation budget',async()=>{
    const heavy='data:image/svg+xml;base64,'+'a'.repeat(7*1024*1024);
    vi.mocked(convertToSketchyDataResult).mockResolvedValueOnce({dataUrl:heavy,width:36,height:36});
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/oversize-ink/2x.gif',{vectorStyle:'noto'});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(result.frameDurations).toEqual([100,180]);
    expect(result.liveSketch).toBe(false);
  });

  it('pre-renders bounded ink variants for slower animated source frames without changing total source timing', async () => {
    const url='https://cdn.betterttv.net/emote/rough-boil-animation/2x.gif';
    vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({
      frames:[
        {dataUrl:'data:image/png;base64,Zmlyc3Q=',delayMs:100},
        {dataUrl:'data:image/png;base64,c2Vjb25k',delayMs:240},
      ],width:36,height:12,
    });
    const result=await getSketchyImage(url,{size:32,boilFrames:4,boilStrength:1.7,vectorStyle:'noto',roughOptions:{seed:42}});
    expect(result.atlas?.frames).toHaveLength(3);
    expect(result.frameDurations).toEqual([100,120,120]);
    expect(result.frameDurations!.reduce((a,b)=>a+b,0)).toBe(340);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(3);
    const calls=vi.mocked(convertToSketchyDataResult).mock.calls;
    expect(calls.map(call=>sourceLabel(call[0]))).toEqual(['Zmlyc3Q=','c2Vjb25k','c2Vjb25k']);
    expect(calls.every(call=>typeof call[0]!=='string'&&'data' in call[0])).toBe(true);
    expect(calls[1][1]!.seed).not.toBe(calls[2][1]!.seed);
    expect(calls[1][1]!.roughness).not.toBe(calls[2][1]!.roughness);
    expect(calls[1][1]!.roughOptions?.seed).not.toBe(calls[2][1]!.roughOptions?.seed);
  });

  it('keeps ink boil enabled for every held source frame', async () => {
    const url='https://cdn.betterttv.net/emote/long-rough-boil-animation/2x.gif';
    vi.mocked(decodeAnimatedFrames).mockResolvedValueOnce({
      frames:Array.from({length:8},(_,i)=>({dataUrl:`data:image/png;base64,${String(i)}`,delayMs:300})),
      width:32,height:32,
    });
    const result=await getSketchyImage(url,{size:32,boilFrames:4});
    expect(result.atlas?.frames).toHaveLength(16);
    expect(result.frameDurations!.reduce((a,b)=>a+b,0)).toBe(2400);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(result.atlas!.frames.length);
  });

  it('retries blocked still-image tracing through the hosted emote endpoint',async()=>{
    const original='https://cdn.betterttv.net/emote/blocked-static/2x.png';
    const proxy='/api/emote?url=blocked-static';
    vi.mocked(getEmoteProxyUrl).mockReturnValue(proxy);
    vi.mocked(convertToSketchyDataResult).mockResolvedValueOnce({
      dataUrl:original,width:36,height:36,
    });
    const result=await getSketchyImage(original,{size:32});
    expect(result.dataUrl).toMatch(/^data:image\/svg\+xml/);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
    expect(convertToSketchyDataResult).toHaveBeenNthCalledWith(2,proxy,expect.objectContaining({size:32}));
  });

  it('retries an animated GIF fetch through the hosted endpoint after CORS rejection',async()=>{
    const original='https://cdn.betterttv.net/emote/blocked-animated/2x.gif';
    const proxy='/api/emote?url=blocked-animated';
    vi.mocked(getEmoteProxyUrl).mockReturnValue(proxy);
    const upstream=vi.fn().mockRejectedValueOnce(new TypeError('CORS'))
      .mockResolvedValueOnce({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(20))});
    vi.stubGlobal('fetch',upstream);
    const result=await getSketchyImage(original,{size:32});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(upstream).toHaveBeenNthCalledWith(2,proxy,expect.objectContaining({mode:'same-origin'}));
  });

  it('recognizes extensionless animated BetterTTV GIFs by MIME, not URL suffix',async()=>{
    const url='https://cdn.betterttv.net/emote/566ca38765dbbdab32ec0560/2x';
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve({
      ok:true,headers:new Headers({'content-type':'image/gif','content-length':'1024'}),
      arrayBuffer:()=>Promise.resolve(new ArrayBuffer(128)),
    })));
    const result=await getSketchyImage(url,{size:32});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(result.frameDurations).toEqual([100,180]);
    expect(decodeAnimatedFrames).toHaveBeenCalledWith(expect.any(ArrayBuffer),'image/gif',32);
    expect(convertToSketchyDataResult).toHaveBeenCalledTimes(2);
  });

  it('detects extensionless animation even when Kick serves generic binary media',async()=>{
    const bytes=Uint8Array.from([71,73,70,56,57,97,1,0,1,0]).buffer;
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve({ok:true,headers:new Headers({'content-type':'binary/octet-stream'}),arrayBuffer:()=>Promise.resolve(bytes)})));
    const result=await getSketchyImage('https://d2egosedh0nm8l.cloudfront.net/emotes/4148074/fullsize',{size:32});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(decodeAnimatedFrames).toHaveBeenCalledWith(expect.any(ArrayBuffer),'image/gif',32);
  });
  it('keeps extensionless static emotes on the normal single-frame tracing path',async()=>{
    const url='https://cdn.frankerfacez.com/emote/128054/2';
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve({
      ok:true,headers:new Headers({'content-type':'image/png'}),
      arrayBuffer:()=>Promise.resolve(new ArrayBuffer(128)),
    })));
    const result=await getSketchyImage(url,{size:32});
    expect(result.dataUrl).toMatch(/^data:image\/svg\+xml/);
    expect(result.frames).toBeUndefined();
    expect(decodeAnimatedFrames).not.toHaveBeenCalled();
  });

  it('does not freeze extensionless GIFs if the CDN exceeds the decoding budget',async()=>{
    const url='https://cdn.betterttv.net/emote/large-gif/2x';
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve({
      ok:true,headers:new Headers({'content-type':'image/gif','content-length':'99999999'}),
      arrayBuffer:()=>Promise.reject(new Error('Should not load oversized animation')),
    })));
    const result=await getSketchyImage(url,{size:32});
    expect(result.dataUrl).toBe(url);
    expect(result.liveSketch).toBe(true);
    expect(convertToSketchyDataResult).not.toHaveBeenCalled();
  });

  it('uses the original asset on actual conversion failure',async()=>{
    vi.mocked(convertToSketchyDataResult).mockRejectedValueOnce(new Error('CORS blocked'));
    const url='https://cdn.frankerfacez.com/emote/128055/2';
    const result=await getSketchyImage(url,{size:28});
    expect(result.dataUrl).toBe(url);
  });

  it('preserves native GIF playback when the CDN blocks pixel access',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('CORS blocked')));
    const url='https://cdn.betterttv.net/emote/denied/2x.gif';
    const result=await getSketchyImage(url,{size:32});
    expect(result.dataUrl).toBe(url);
    expect(result.liveSketch).toBe(true);
    expect(result.frames).toBeUndefined();
    expect(decodeAnimatedFrames).not.toHaveBeenCalled();
  });

  it('uses ScribblyV-style composed GIF frames for rough animated emotes',async()=>{
    const url='https://cdn.betterttv.net/emote/gif-unique/2x.gif';
    const result=await getSketchyImage(url,{size:32});
    expect(result.atlas?.frames).toHaveLength(2);
    expect(result.frameDurations).toEqual([100,180]);
    expect(result.dataUrl).toMatch(/^data:image\/png/);
    expect(decodeAnimatedFrames).toHaveBeenCalledWith(expect.any(ArrayBuffer),'image/gif',32);
  });
});

describe('direct SVG artwork in the live image pipeline', () => {
  it('roughens a native multicolor SVG emote without raster tracing', async () => {
    vi.mocked(convertToSketchyDataResult).mockClear();
    const art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24"><path fill="#df7759" d="M1 1h46v22H1z"/><path d="M8 12h28" stroke="#363029" fill="none"/></svg>';
    const source='data:image/svg+xml,' + encodeURIComponent(art);
    const result=await getSketchyImage(source,{size:36,outlineRegions:true,roughness:1.2});
    expect(result.dataUrl).toMatch(/^data:image\/svg\+xml/);
    const svg=decodeURIComponent(result.dataUrl.slice(result.dataUrl.indexOf(',')+1));
    const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
    expect(doc.querySelectorAll('path').length).toBeGreaterThan(2);
    expect(svg).toContain('#df7759');
    expect(result).toMatchObject({width:36,height:18,liveSketch:false});
    expect(convertToSketchyDataResult).not.toHaveBeenCalled();
  });

  it('roughens an SVG badge without tracing an enclosing perimeter', async () => {
    vi.mocked(convertToSketchyDataResult).mockClear();
    const art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#ffc040"/><path d="M4 10h12" fill="none" stroke="#222"/></svg>';
    const result=await getSketchyImage('data:image/svg+xml,'+encodeURIComponent(art),{size:18,outlineRegions:false,fillWeight:1.2});
    const svg=decodeURIComponent(result.dataUrl.slice(result.dataUrl.indexOf(',')+1));
    const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
    const roughGroups=doc.querySelectorAll('svg > g');
    expect(roughGroups.length).toBe(2);
    expect([...roughGroups[0].querySelectorAll('path')].every(p=>p.getAttribute('stroke')==='#ffc040')).toBe(true);
    expect(result).toMatchObject({width:18,height:18,liveSketch:false});
    expect(convertToSketchyDataResult).not.toHaveBeenCalled();
  });
});

describe('animated vector style propagation', () => {
  it('keeps animated frame timing and sends the Noto mode through to every decoded frame', async () => {
    vi.stubGlobal('Image', class {
      width=36; height=18; naturalWidth=36; naturalHeight=18;
      onload: (()=>void)|null=null;
      onerror: (()=>void)|null=null;
      set src(_value:string) { queueMicrotask(()=>this.onload?.()); }
    });
    vi.mocked(convertToSketchyDataResult).mockClear();
    vi.mocked(decodeAnimatedFrames).mockClear();
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue({
      ok:true,headers:new Headers({'content-type':'image/gif'}),
      arrayBuffer:()=>Promise.resolve(new ArrayBuffer(128)),
    }));
    const result=await getSketchyImage('https://cdn.betterttv.net/emote/noto-animation-test/2x.gif',
      {size:36,vectorStyle:'noto'});
    expect(result.frameDurations).toEqual([100,180]);
    expect(result.atlas?.frames).toHaveLength(2);
    expect(vi.mocked(convertToSketchyDataResult)).toHaveBeenCalledTimes(2);
    for(const call of vi.mocked(convertToSketchyDataResult).mock.calls) {
      expect(call[1]).toMatchObject({vectorStyle:'noto'});
    }
    vi.unstubAllGlobals();
  });
});

describe('full live Noto rough settings applied to native SVG artwork', () => {
  it('uses fillStyle and hachureGap in real output and splits the cache when settings change', async () => {
    const original='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#ebba47"/></svg>';
    const url='data:image/svg+xml,'+encodeURIComponent(original);
    const base={roughness:1.2,size:36,vectorStyle:'noto' as const};
    const defaultOptions={...base,roughOptions:{fillStyle:'hachure' as const,hachureGap:2,seed:42}};
    const changedOptions={...base,roughOptions:{fillStyle:'dots' as const,hachureGap:7,seed:42}};
    const first=await getSketchyImage(url,defaultOptions);
    const second=await getSketchyImage(url,changedOptions);
    const extract=(dataUrl:string)=>decodeURIComponent(dataUrl.split(',')[1] ?? '');
    expect(first.liveSketch).toBe(false);
    expect(second.liveSketch).toBe(false);
    expect(extract(first.dataUrl)).not.toBe(extract(second.dataUrl));
    expect(extract(first.dataUrl)).toContain('#ebba47');
    expect(extract(second.dataUrl)).toContain('#ebba47');
  });
});
