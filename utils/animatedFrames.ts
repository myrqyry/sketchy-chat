import {fitSketchyDimensions,type ImageSizeFit} from './imageSizing';
import { parseGIF, decompressFrame } from 'gifuct-js';

export interface DecodedSketchFrame {
  dataUrl: string;
  delayMs: number;
}

interface FrameMetadata {
  delayMs:number;
  index: number;
  frameCount: number;
  width: number;
  height: number;
}

export interface StreamedSketchFrame extends FrameMetadata {dataUrl:string}
export interface StreamedPixelFrame extends FrameMetadata {pixels:ImageData}
type Capture<T>=(canvas:HTMLCanvasElement,context:CanvasRenderingContext2D)=>T;

export interface DecodedSketchAnimation {
  frames: DecodedSketchFrame[];
  width: number;
  height: number;
}

// Decode all frames, not a style-dependent subset. Bound genuinely excessive
// input and decompression size independently from the artwork renderer.
export const MAX_ANIMATION_FRAMES = 4096;
export const MAX_ANIMATION_BYTES = 2 * 1024 * 1024;

interface DecoderFrame {
  image: CanvasImageSource & {
    displayWidth: number;
    displayHeight: number;
    duration?: number;
    close(): void;
  };
}
interface Decoder {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode(options: { frameIndex: number }): Promise<DecoderFrame>;
  close(): void;
}
type DecoderClass = new (options: { data: ArrayBuffer; type: string }) => Decoder;

const validateFrameCount = (count: number): void => {
  if (!Number.isInteger(count) || count < 1 || count > MAX_ANIMATION_FRAMES) throw new Error('Animated asset frame count exceeds limit');
};

const fitAnimationDimensions = (width: number, height: number, size: number, sizeFit:ImageSizeFit='contain') => {
  // GIF disposal compositing uses a full-size canvas. Emotes never need huge source rasters.
  if (width < 1 || height < 1 || width > 512 || height > 512) throw new Error('Animated emote dimensions exceed budget');
  return fitSketchyDimensions(width,height,Math.min(size,sizeFit==='height'?height:Math.max(width,height)),sizeFit);
};
const frameDelay = (ms: number): number =>
  Math.max(10, Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 100);

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  if (!context) throw new Error('Canvas unavailable for animated emote');
  return {canvas, context};
};

async function* decodeWebCodecs<T>(bytes: ArrayBuffer, mimeType: string, maxSize: number,capture:Capture<T>,sizeFit:ImageSizeFit): AsyncGenerator<FrameMetadata & T, void> {
  const DecoderConstructor = (window as unknown as { ImageDecoder?: DecoderClass }).ImageDecoder;
  if (!DecoderConstructor) throw new Error('WebCodecs ImageDecoder unavailable');
  const decoder = new DecoderConstructor({data: bytes.slice(0), type: mimeType});
  try {
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
    validateFrameCount(count);
    let output: ReturnType<typeof makeCanvas> | undefined;
    for (let index=0; index<count; index++) {
      const {image} = await decoder.decode({frameIndex:index});
      let frame: FrameMetadata & T;
      try {
        output ??= (() => {
          const dims = fitAnimationDimensions(image.displayWidth,image.displayHeight,maxSize,sizeFit);
          return makeCanvas(dims.width,dims.height);
        })();
        const {canvas,context}=output;
        context.clearRect(0,0,canvas.width,canvas.height);
        context.drawImage(image,0,0,canvas.width,canvas.height);
        frame={
          ...capture(canvas,context),
          delayMs:frameDelay((image.duration ?? 100000) / 1000),
          index,frameCount:count,width:canvas.width,height:canvas.height,
        };
      } finally { image.close(); }
      // Decoder only advances when the drawing consumer requests another frame.
      yield frame;
    }
  } finally { decoder.close(); }
}

function* decodeGifFallback<T>(bytes: ArrayBuffer, maxSize: number,capture:Capture<T>,sizeFit:ImageSizeFit): Generator<FrameMetadata & T, void> {
  const parsed = parseGIF(bytes);
  const rawFrames = parsed.frames.filter(frame => 'image' in frame);
  validateFrameCount(rawFrames.length);
  const originalWidth = parsed.lsd.width;
  const originalHeight = parsed.lsd.height;
  const dims = fitAnimationDimensions(originalWidth,originalHeight,maxSize,sizeFit);
  const stage = makeCanvas(originalWidth,originalHeight);
  const output = makeCanvas(dims.width,dims.height);

  for (let index=0; index<rawFrames.length; index++) {
    const rawFrame=rawFrames[index];
    // Validate each patch before gifuct-js expands its compressed pixels.
    const patchDims=rawFrame.image.descriptor;
    fitAnimationDimensions(patchDims.width,patchDims.height,maxSize);
    const frame = decompressFrame(rawFrame, parsed.gct, true);
    const {left,top,width,height} = frame.dims;
    const backup = frame.disposalType === 3
      ? stage.context.getImageData(0,0,originalWidth,originalHeight) : null;
    const patch = makeCanvas(width,height);
    patch.context.putImageData(new ImageData(new Uint8ClampedArray(frame.patch),width,height),0,0);
    stage.context.drawImage(patch.canvas,left,top);
    const delayMs = frameDelay(frame.delay || 100);
    output.context.clearRect(0,0,dims.width,dims.height);
    output.context.drawImage(stage.canvas,0,0,dims.width,dims.height);
    const captured=capture(output.canvas,output.context);
    if (frame.disposalType === 2) stage.context.clearRect(left,top,width,height);
    else if (backup) stage.context.putImageData(backup,0,0);
    yield {...captured,delayMs,index,frameCount:rawFrames.length,...dims};
  }
}

/** Pull-based decoding: retain only the compositing canvases and one source
 * frame at a time. A GIF fallback restarts at index zero, so consumers must
 * discard an incomplete prefix before accepting the new sequence. */
async function* streamCapturedFrames<T>(
  bytes: ArrayBuffer, mimeType: 'image/gif' | 'image/webp', maxSize: number,capture:Capture<T>,sizeFit:ImageSizeFit,
): AsyncGenerator<FrameMetadata & T, void> {
  if (!bytes.byteLength || bytes.byteLength > MAX_ANIMATION_BYTES) throw new Error('Animated asset exceeds byte limit');
  if (!['image/gif','image/webp'].includes(mimeType)) throw new Error('Unsupported animation type');
  try {
    yield* decodeWebCodecs(bytes,mimeType,maxSize,capture,sizeFit);
  } catch (error) {
    if (mimeType !== 'image/gif') throw error;
    yield* decodeGifFallback(bytes,maxSize,capture,sizeFit);
  }
}

/** Production: immutable RGBA snapshots, no image encoding or reload. */
export function streamAnimatedPixels(bytes:ArrayBuffer,mimeType:'image/gif'|'image/webp',maxSize:number,sizeFit:ImageSizeFit='contain'):AsyncGenerator<StreamedPixelFrame,void>{
  return streamCapturedFrames(bytes,mimeType,maxSize,(canvas,context)=>({pixels:context.getImageData(0,0,canvas.width,canvas.height)}),sizeFit);
}

/** PNG reference path for diagnostics and independent still-art comparison. */
export function streamAnimatedFrames(bytes:ArrayBuffer,mimeType:'image/gif'|'image/webp',maxSize:number,sizeFit:ImageSizeFit='contain'):AsyncGenerator<StreamedSketchFrame,void>{
  return streamCapturedFrames(bytes,mimeType,maxSize,canvas=>({dataUrl:canvas.toDataURL('image/png')}),sizeFit);
}

/** Collecting convenience API for diagnostics; production conversion consumes
 * the stream directly rather than materializing all decoded source frames. */
export async function decodeAnimatedFrames(
  bytes: ArrayBuffer, mimeType: 'image/gif' | 'image/webp', maxSize: number,
): Promise<DecodedSketchAnimation> {
  const frames: DecodedSketchFrame[]=[];
  let width=0,height=0;
  for await (const frame of streamAnimatedFrames(bytes,mimeType,maxSize)) {
    if (frame.index===0) frames.length=0;
    width=frame.width;
    height=frame.height;
    frames.push({dataUrl:frame.dataUrl,delayMs:frame.delayMs});
  }
  return {frames,width,height};
}
