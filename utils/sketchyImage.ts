import { SketchyImageResult } from '../types';
import { loadFromOpfs, saveToOpfs } from './opfsStorage';
import { createImageResultCache } from './imageResultCache';
import {normalizeEmoteFrameThreshold} from './emoteFramePolicy';
import { imageRenderKey } from './imageRenderKey';
import { createConversionQueue } from './conversionQueue';
import { convertToSketchyDataResult, type SketchyConvertOptions } from './sketchyConverter';
import { createInkAtlasBuilder, type InkDrawing } from './inkAtlas';
import { isAnimatedWebp } from './animatedImage';
import { streamAnimatedPixels, MAX_ANIMATION_BYTES, type StreamedPixelFrame } from './animatedFrames';
import { getEmoteProxyUrl, parseApprovedEmoteSource } from './emoteSource';
import { isNativeSvgSource, roughenNativeSvg } from './nativeSvg';
import type { ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

export interface SketchyImageOptions {
  roughness?: number;
  fillWeight?: number;
  outlineRegions?: boolean;
  bowing?: number;
  stroke?: string;
  background?: string;
  size?: number;
  strokeWidth?: number;
  boilFrames?: number;
  optimizeLongEmotes?: boolean;
  emoteFrameThreshold?: number;
  boilStrength?: number;
  vectorStyle?: 'classic' | 'noto';
  roughOptions?: Partial<ImageRoughSettings>;
}

// Browser-only tracing remains constrained by remote CDN pixel/CORS access.
const CACHE_VERSION = 22; // raw frame snapshots and shared lossless ink atlases
const sketchyImageCache = createImageResultCache(500, 32 * 1024 * 1024);
const conversionQueue = createConversionQueue(4, 48);

/** Read intrinsic dimensions without canvas access or CORS permission.
 * Browsers can display animated frames natively even when pixels are tainted.
 */
export const fitSketchyDimensions = (width: number, height: number, maxSize: number) => {
  if (!(width > 0 && height > 0)) return {width:maxSize,height:maxSize};
  const scale = Math.min(maxSize / width, maxSize / height);
  return { width:Math.max(1,Math.round(width*scale)), height:Math.max(1,Math.round(height*scale)) };
};

const nativeDimensions = (url:string, size:number):Promise<{width:number;height:number}> => new Promise(resolve => {
  const image = new Image();
  let settled=false;
  const finish = (dimensions:{width:number;height:number}) => {
    if(settled)return;
    settled=true;
    clearTimeout(timer);
    image.onload=null;
    image.onerror=null;
    resolve(dimensions);
  };
  // Asset loading must never indefinitely block message display.
  const timer = setTimeout(()=>{ finish({width:size,height:size}); },1700);
  image.onload=()=>{ finish(fitSketchyDimensions(image.naturalWidth||image.width,image.naturalHeight||image.height,size)); };
  image.onerror=()=>{ finish({width:size,height:size}); };
  image.src=url;
});

/** The base brush and the ink variant seed are identical for still and
 * decoded source frames. Motion changes when a drawing is shown, not how
 * the source is interpreted. */
function frameInkOptions(options: SketchyImageOptions, variant: number, roughnessOffset = 0, bowingOffset = 0): SketchyConvertOptions {
  const strength = Math.max(0, options.boilStrength ?? 1);
  return {
    size: options.size ?? 32,
    roughness: Math.max(0.1,(options.roughness ?? 1.6) + roughnessOffset * strength),
    bowing: Math.max(0.1,(options.bowing ?? 1) + bowingOffset * strength),
    fillWeight: options.fillWeight, outlineRegions: options.outlineRegions,
    strokeWidth: options.strokeWidth, stroke:'transparent', background:'transparent',
    vectorStyle: options.vectorStyle, seed:42 + variant * 97,
    roughOptions: options.roughOptions ? {
      ...options.roughOptions, seed:(options.roughOptions.seed ?? 42) + variant * 97,
    } : undefined,
  };
}

const createSketchySvgDataUrl = async (url: string, options: SketchyImageOptions): Promise<SketchyImageResult> => {
  const maxDim = options.size ?? 32;
  const frameCount = Math.max(1, Math.min(4, Math.round(options.boilFrames ?? 1)));

  try {
    const frames: string[] = [];
    let dimensions = {width:maxDim,height:maxDim};
    for (let i = 0; i < frameCount; i++) {
      const phase = frameCount > 1 ? i / frameCount : 0;
      const wave = Math.sin(phase * Math.PI * 2);
      const waveCos = Math.cos(phase * Math.PI * 2) - 1;
      const traced = await convertToSketchyDataResult(url,
        frameInkOptions(options,i,wave * 0.18,waveCos * 0.14));
      if (!traced.dataUrl.startsWith('data:image/svg+xml')) {
        return {dataUrl:url,width:traced.width,height:traced.height,liveSketch:true};
      }
      if(i===0) dimensions={width:traced.width,height:traced.height};
      frames.push(traced.dataUrl);
    }

    return {
      dataUrl: frames[0],
      frames: frames.length > 1 ? frames : undefined,
      ...dimensions,
      liveSketch: frames[0] === url,
    };
  } catch (err) {
    console.warn('[sketchyImage] sketchyConverter failed, falling back to original URL', err);
    return { dataUrl: url, ...(await nativeDimensions(url,maxDim)),liveSketch:true };
  }
};


// Keep the deadline alive through body consumption, not just response headers.
function assetFetchSignal(): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(8000);
  const controller = new AbortController();
  setTimeout(() => { controller.abort(); }, 8000);
  return controller.signal;
}

const fetchReadableEmote = async (url:string, range?:string):Promise<Response> => {
  const init:RequestInit={mode:'cors',signal:assetFetchSignal(),...(range?{headers:{Range:range}}:{})};
  const proxy=getEmoteProxyUrl(url);
  try {
    const direct=await fetch(url,init);
    if(direct.ok || !proxy)return direct;
  } catch(error) {
    if(!proxy)throw error;
  }
  // Only the allowlisted endpoint can be used as the fallback. It does not
  // receive caller cookies or the upstream URL as an unrestricted fetch target.
  return fetch(proxy,{...init,mode:proxy.startsWith('/')?'same-origin':'cors',credentials:'omit',signal:assetFetchSignal()});
};

/** Exact byte identity, not a lossy hash. Bounded chunk lengths avoid
 * overflowing the argument stack for large permitted source dimensions. */
function pixelIdentity(pixels:ImageData):string{
  const parts=[String(pixels.width)+'x'+String(pixels.height)+':'];
  for(let offset=0;offset<pixels.data.length;offset+=8192)
    parts.push(String.fromCharCode(...pixels.data.subarray(offset,offset+8192)));
  return parts.join('');
}

const createRoughAnimation = async (
  url: string, options: SketchyImageOptions, mimeType: 'image/gif' | 'image/webp',
  preloadedBytes?: ArrayBuffer,
): Promise<SketchyImageResult> => {
  let bytes = preloadedBytes;
  if (!bytes) {
    const response = await fetchReadableEmote(url);
    if (!response.ok) throw new Error('Unable to fetch animated asset for tracing');
    const announcedSize = Number(response.headers?.get('content-length') ?? 0);
    if (announcedSize > MAX_ANIMATION_BYTES) throw new Error('Animated asset too large');
    bytes = await response.arrayBuffer();
  }
  if (bytes.byteLength > MAX_ANIMATION_BYTES) throw new Error('Animated asset too large');
  // Bound the decoded source buffer; independent frame drawing can overlap
  // CPU geometry workers and browser raster/encoding work. Append in source
  // order, not completion order, and share duplicate in-flight drawings.
  const boil = (options.boilFrames ?? 1) > 1;
  let atlasBuilder=createInkAtlasBuilder();
  const packed = new Map<string, Promise<InkDrawing>>();
  const packedSizes=new Map<string,number>();
  let packedBytes=0;
  const durations: number[] = [];
  let firstWidth = 0, firstHeight = 0;
  let sourceCount=0, expectedCount=0;
  type SelectedFrame=StreamedPixelFrame & {originalDelayMs?:number};
  let batch:SelectedFrame[]=[];
  let retained:SelectedFrame|undefined;
  let halve=false;
  async function renderSource(source:SelectedFrame){
    // A merged dwell must not accidentally introduce extra boil drawings.
    const variants=boil && (source.originalDelayMs??source.delayMs)>=160 ? 2 : 1;
    const identity=pixelIdentity(source.pixels);
    const result:{frame:InkDrawing;delayMs:number}[]=[];
    for(let phase=0;phase<variants;phase++){
      const key=String(phase)+':'+identity;
      let pending=packed.get(key);
      if(pending===undefined){
        const variant=phase;
        pending=(async()=>{
          const traced=await convertToSketchyDataResult(source.pixels,
            frameInkOptions(options,variant,variant*0.14,variant*0.12));
          if(!traced.dataUrl.startsWith('data:image/svg+xml'))throw new Error('Animated frame tracing did not produce an SVG');
          return traced;
        })();
      }
      packed.delete(key);
      packed.set(key,pending);
      const frame=await pending;
      if(packed.get(key)===pending&&!packedSizes.has(key)){
        const weight=(frame.dataUrl.length+key.length)*2;
        packedSizes.set(key,weight);
        packedBytes+=weight;
      }
      while(packed.size>64||packedBytes>16*1024*1024){
        const oldest=packed.keys().next();
        if(oldest.done!==false)break;
        packed.delete(oldest.value);
        packedBytes-=packedSizes.get(oldest.value)??0;
        packedSizes.delete(oldest.value);
      }
      result.push({frame,delayMs:variants===1 ? source.delayMs :
        phase===0 ? Math.floor(source.delayMs/2) : Math.ceil(source.delayMs/2)});
    }
    return result;
  }
  async function flush(){
    if(batch.length===0)return;
    const current=batch;
    batch=[];
    // Wait for all siblings even on failure, so jobs don't escape the
    // conversion queue's lifetime and inflate concurrency.
    const results=await Promise.allSettled(current.map(renderSource));
    for(const result of results){
      if(result.status==='rejected')throw result.reason;
      for(const {frame,delayMs} of result.value){
        if(durations.length===0){firstWidth=frame.width;firstHeight=frame.height;}
        await atlasBuilder.append(frame);
        durations.push(delayMs);
      }
    }
    await new Promise<void>(resolve=>{setTimeout(resolve,0);});
  }
  for await (const source of streamAnimatedPixels(bytes,mimeType,options.size ?? 32)) {
    if(source.index===0){
      batch=[];
      retained=undefined;
      halve=options.optimizeLongEmotes!==false && source.frameCount>normalizeEmoteFrameThreshold(options.emoteFrameThreshold);
      atlasBuilder=createInkAtlasBuilder();
      packed.clear();
      packedSizes.clear();packedBytes=0;
      durations.length=0;
      sourceCount=0;
      expectedCount=source.frameCount;
      if(expectedCount<2)throw new Error('Animation does not have multiple frames');
    }
    if(source.index!==sourceCount || source.frameCount!==expectedCount)throw new Error('Invalid animation sequence');
    sourceCount++;
    // Decode every composed frame (GIF disposal still matters), but trace
    // only even indices. Carry the following frame's dwell onto its predecessor.
    if(halve){
      if(source.index%2===0){
        retained={...source,originalDelayMs:source.delayMs};
      }else{
        if(retained===undefined)throw new Error('Missing retained animation frame');
        batch.push({...retained,delayMs:retained.delayMs+source.delayMs});
        retained=undefined;
      }
    }else batch.push(source);
    if(batch.length===4)await flush();
  }
  if(retained!==undefined)batch.push(retained);
  await flush();
  if (sourceCount!==expectedCount || sourceCount<2) throw new Error('Incomplete animation sequence');
  const atlas=await atlasBuilder.finish();
  return {
    dataUrl: atlas.pages[0].dataUrl,
    atlas,
    frameDurations: durations,
    width: firstWidth, height: firstHeight, liveSketch: false,
  };
};

// === CACHING ===

const hashKey = (s: string): string => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(16);
};

export const getSketchyImage = (url: string, options: SketchyImageOptions = {}): Promise<SketchyImageResult> => {
  // Per-user stroke/background colors are deliberately excluded from the key:
  // the generated contour SVG uses neutral ink and retains the asset's colors.
  const cacheKey = hashKey(String(CACHE_VERSION) + '|' + url + '|' + imageRenderKey(options));

  const cached = sketchyImageCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  let isNativeAnimation = false;
  const request = (async (): Promise<SketchyImageResult> => {
    try {
      console.debug('[sketchyImage] Starting conversion for:', url);
      const persistentMatch = await loadFromOpfs<SketchyImageResult>(cacheKey).catch(() => null);
      if (persistentMatch) return persistentMatch;

      const scheduled = conversionQueue.submit(async (): Promise<SketchyImageResult> => {
        // Native vector artwork already contains real paths; do not rasterize it.
        if (isNativeSvgSource(url)) {
          try {
            const result = await roughenNativeSvg(url, options, fetchReadableEmote);
            void saveToOpfs(cacheKey, result).catch(error =>
              { console.warn('[sketchyImage] Native SVG cache save failed:', error); }
            );
            return result;
          } catch (error) {
            console.warn('[sketchyImage] SVG conversion unavailable; keeping source', error);
            return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
          }
        }

        if (/\.gif(?:$|[?#])/i.test(url)) {
          try {
            const result = await createRoughAnimation(url, options, 'image/gif');
            void saveToOpfs(cacheKey,result).catch(error=>{ console.warn('Animation cache save failed:',error); });
            return result;
          } catch (error) {
            console.warn('[sketchyImage] GIF trace unavailable; keeping original animation', error);
            isNativeAnimation = true;
            return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
          }
        }

        // Inspect WebP metadata before attempting frame-level conversion.
        // VP8X header first; leave animation intact rather than freezing it.
        if (/\.webp(?:$|[?#])/i.test(url)) {
          const header = await fetchReadableEmote(url,'bytes=0-63');
          if (!header.ok) throw new Error('Cannot inspect WebP animation metadata');
          if (isAnimatedWebp(await header.arrayBuffer())) {
            try {
              const result = await createRoughAnimation(url, options, 'image/webp');
              void saveToOpfs(cacheKey,result).catch(error=>{ console.warn('Animation cache save failed:',error); });
              return result;
            } catch (error) {
              console.warn('[sketchyImage] WebP trace unavailable; keeping original animation', error);
              isNativeAnimation = true;
              return { dataUrl: url, ...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true };
            }
          }
        }

        // Provider image URLs are frequently extensionless (for example BTTV
        // /emote/<id>/2x). Inspect actual media type so animated GIFs are not
        // silently converted into a single frozen image.
        if (parseApprovedEmoteSource(url) &&
            !/\.(?:gif|webp|png|jpe?g|avif|svg)$/i.test(new URL(url).pathname)) {
          const inspected = await fetchReadableEmote(url);
          if (!inspected.ok) throw new Error('Cannot identify extensionless emote format');
          const mime = inspected.headers?.get('content-type')?.split(';')[0]?.trim().toLowerCase();
          const declaredBytes = Number(inspected.headers?.get('content-length') ?? 0);
          if (declaredBytes > MAX_ANIMATION_BYTES) {
            isNativeAnimation = true;
            return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
          }
          if (mime === 'image/gif' || mime === 'image/webp' || mime === 'binary/octet-stream' || mime === 'application/octet-stream') {
            const bytes = await inspected.arrayBuffer();
            if (bytes.byteLength > MAX_ANIMATION_BYTES) {
              isNativeAnimation = true;
              return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
            }
            const header = new Uint8Array(bytes,0,Math.min(6,bytes.byteLength));
            const gif = mime === 'image/gif' || /^GIF8[79]a$/.test(String.fromCharCode(...header));
            if (gif || isAnimatedWebp(bytes)) {
              try {
                const result = await createRoughAnimation(url,options,gif ? 'image/gif' : 'image/webp',bytes);
                void saveToOpfs(cacheKey,result).catch(error=>{ console.warn('Animation cache save failed:',error); });
                return result;
              } catch (error) {
                console.warn('[sketchyImage] Extensionless animation trace unavailable; retaining motion',error);
                isNativeAnimation = true;
                return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
              }
            }
          }
        }

        console.debug('[sketchyImage] OPFS cache miss, calling createSketchySvgDataUrl');

        let result = await createSketchySvgDataUrl(url, options);
        if (result.dataUrl === url) {
          const proxy=getEmoteProxyUrl(url);
          if (proxy) {
            const retry=await createSketchySvgDataUrl(proxy,options);
            if (retry.dataUrl.startsWith('data:image/svg+xml')) result=retry;
          }
        }

        console.debug('[sketchyImage] Conversion complete, result (first 50 chars):', result.dataUrl.substring(0, 50));

        if (result.dataUrl !== url) {
          saveToOpfs(cacheKey, result).catch(err => { console.warn('OPFS save failed:', err); });
        }

        return result;
      });
      // A saturated queue must not stall an entire chat message. The raw
      // artwork (including native motion) remains displayable; do not cache
      // this temporary fallback, so a later request can try again.
      if (scheduled === null) return { dataUrl: url, liveSketch: true };
      return await scheduled;
    } catch (error) {
      console.warn('Sketchy image generation/loading failed, using original image.', error);
      console.warn('[sketchyImage] Warning: Original image dimensions may not match configured size');
      // The original image URL may have different dimensions than maxDim
      // We can't know the actual dimensions without loading it, so we use the configured size
      return {dataUrl:url,...(await nativeDimensions(url,options.size ?? 32)),liveSketch:true};
    }
  })();

  const retryable = request.then(result => {
    // Unreadable animations retain native playback without retry storms.
    // The original is an explicitly unconverted fallback, never cached to disk.
    if (result.dataUrl === url && !isNativeAnimation &&
      sketchyImageCache.get(cacheKey) === retryable) {
      sketchyImageCache.delete(cacheKey);
    }
    return result;
  });
  sketchyImageCache.set(cacheKey, retryable);
  return retryable;
};
