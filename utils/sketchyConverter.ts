import {fitSketchyDimensions,type ImageSizeFit} from './imageSizing';
import type { RoughOptions } from '../types';
import { traceRasterGeometry } from './rasterGeometry';
import { traceRustorizer } from './rustorizerTrace';
import { needsDetailTrace } from './rustorizerGeometry';
import { renderImageInk } from './imageInkRenderer';
import type { ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

/**
 * sketchyConverter.ts
 *
 * Long-term reusable core for high-quality emote/badge → sketchy SVG conversion.
 *
 * Uses vtracer (via rasterToSVG) for clean vectorization + Rough.js for hand-drawn style.
 */

export interface SketchyConvertOptions extends Partial<RoughOptions> {
  size?: number;
  sizeFit?: ImageSizeFit;
  background?: string;
  stroke?: string;
  preserveAspectRatio?: boolean;
  outlineRegions?: boolean;
  vectorStyle?: 'classic' | 'noto';
  roughOptions?: Partial<ImageRoughSettings>;
}

export interface SketchyConvertResult {
  fallbackSrc?: string;
  usedDetailRescue?: boolean;
  svg: string;
  width: number;
  height: number;
}

function encodeSvgBase64(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const cleanup = () => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
    };
    const timer = setTimeout(() => {
      cleanup();
      img.src = '';
      reject(new Error('Image load timed out'));
    }, 5000);
    img.onload = () => { cleanup(); resolve(img); };
    img.onerror = () => { cleanup(); reject(new Error('Image load failed')); };
    img.src = src;
  });
}

/** One interpolation policy for decoded pixels and ordinary images. */
export async function prepareRasterForTrace(source:string|HTMLImageElement|ImageData,size:number,sizeFit:ImageSizeFit='contain'){
  const image=typeof source==='string'?await loadImage(source):source;
  const {width,height}=fitSketchyDimensions(image.width,image.height,size,sizeFit);
  const desiredUpsample=Math.max(1,48/Math.min(width,height));
  const upsample=sizeFit==='height'?Math.min(512/Math.max(width,height),desiredUpsample):desiredUpsample;
  const traceWidth=Math.max(1,Math.min(512,Math.ceil(width*upsample)));
  const traceHeight=Math.max(1,Math.min(512,Math.ceil(height*upsample)));
  if('data' in image && image.width===traceWidth&&image.height===traceHeight)
    return {width,height,traceWidth,traceHeight,inkPixels:image.data};
  let drawable:CanvasImageSource;
  if('data' in image){
    const snapshot=document.createElement('canvas');
    snapshot.width=image.width;snapshot.height=image.height;
    const context=snapshot.getContext('2d',{willReadFrequently:true});
    if(context===null)throw new Error('2D canvas unavailable for decoded pixels');
    context.putImageData(image,0,0);
    drawable=snapshot;
  }else drawable=image;
  const canvas=document.createElement('canvas');
  canvas.width=traceWidth;canvas.height=traceHeight;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(context===null)throw new Error('2D canvas unavailable for tracing');
  context.drawImage(drawable,0,0,traceWidth,traceHeight);
  return {width,height,traceWidth,traceHeight,inkPixels:context.getImageData(0,0,traceWidth,traceHeight).data};
}

export async function convertToSketchySvg(
  source: string | HTMLImageElement | ImageData,
  options: SketchyConvertOptions = {}
): Promise<SketchyConvertResult> {
  const {
    size = 64,
    roughness = 1.6,
    fillWeight = 1,
    outlineRegions = true,
    strokeWidth = 1.2,
    stroke = '#111111',
    seed,
    vectorStyle = 'classic',
    roughOptions,
  } = options;

  const {width,height,traceWidth,traceHeight,inkPixels}=await prepareRasterForTrace(source,size,options.sizeFit);

  const {svg:initialTrace,strokes}=await traceRasterGeometry(inkPixels,traceWidth,traceHeight);
  let tracedSvg=initialTrace;

  // Geometry recovery is independent of input format, ink settings and motion.
  let rescuedTrace = false;
  if (needsDetailTrace(tracedSvg)) {
    const detail = await traceRustorizer(inkPixels, traceWidth, traceHeight);
    if (detail !== null && detail !== '') {
      tracedSvg = detail;
      rescuedTrace = true;
    }
  }

  // A genuinely transparent frame is valid source motion. Missing geometry
  // for opaque pixels is an actual conversion failure, never a successful conversion.
  const tracedDoc = tracedSvg === null || tracedSvg === '' ? null : new DOMParser().parseFromString(tracedSvg, 'image/svg+xml');
  const transparent = !tracedDoc?.querySelector('path[d]') &&
    !inkPixels.some((value,index) => index % 4 === 3 && value > 0);
  if (!tracedDoc?.querySelector('path[d]') && !transparent) {
    const fallbackSrc = typeof source === 'string'
      ? source : source instanceof HTMLImageElement ? (source.currentSrc || source.src) : null;
    if (fallbackSrc !== null && fallbackSrc !== '') return { fallbackSrc, svg: '', width, height };
    throw new Error('Unable to trace image into sketchy paths');
  }

  // The trace supplies geometry and pigment only. Neither its source type,
  // shape count nor the engine that produced it selects an ink treatment.
  const ns = 'http://www.w3.org/2000/svg';
  const margin = Math.ceil(strokeWidth * 1.8 + roughness * 1.2);
  const svgW = width + margin * 2;
  const svgH = height + margin * 2;
  const svgElement = document.createElementNS(ns, 'svg');
  svgElement.setAttribute('width', String(svgW));
  svgElement.setAttribute('height', String(svgH));
  svgElement.setAttribute('viewBox', '0 0 ' + String(svgW) + ' ' + String(svgH));
  if (transparent) {
    return {svg:new XMLSerializer().serializeToString(svgElement),width:svgW,height:svgH};
  }
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('transform', 'translate(' + String(margin) + ', ' + String(margin) + ')');
  const tracedGroup = document.createElementNS(ns, 'g');
  tracedGroup.setAttribute('transform', 'scale(' + String(width / traceWidth) + ' ' + String(height / traceHeight) + ')');
  tracedGroup.setAttribute('data-traced-regions', '');
  if (vectorStyle === 'noto') tracedGroup.setAttribute('data-noto-vector-rough', '');

  const markup = tracedSvg?.replace(/<svg(?=[\s>])(?![^>]*xmlns\s*=)/, '<svg xmlns="http://www.w3.org/2000/svg"') ?? '';
  const geometry = new DOMParser().parseFromString(markup, 'image/svg+xml');
  geometry.documentElement.setAttribute('viewBox', '0 0 ' + String(traceWidth) + ' ' + String(traceHeight));
  // Detail recovery is geometry, not another paint mode. The same roughifier
  // draws these open strokes and the colored regions together.
  if (traceWidth <= 256 && traceHeight <= 256) {
    if (strokes.length) {
      const interior = geometry.createElementNS(ns, 'g');
      interior.setAttribute('id', 'interior-ink');
      for (const points of strokes) {
        const path = geometry.createElementNS(ns, 'path');
        path.setAttribute('d', points.map(([x,y], index) => (index === 0 ? 'M' : 'L') + String(x) + ' ' + String(y)).join(' '));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', stroke === 'transparent' ? '#26222c' : stroke);
        path.setAttribute('stroke-width', String(Math.max(0.4, strokeWidth * 0.45)));
        interior.appendChild(path);
      }
      geometry.documentElement.appendChild(interior);
    }
  }
  const roughened = renderImageInk(new XMLSerializer().serializeToString(geometry.documentElement), {
    vectorStyle, roughOptions, roughness, fillWeight, strokeWidth, outlineRegions,
    bowing: options.bowing, seed,
  });
  const roughDoc = new DOMParser().parseFromString(roughened, 'image/svg+xml');
  for (const child of Array.from(roughDoc.documentElement.children)) {
    tracedGroup.appendChild(document.importNode(child, true));
  }
  if (!tracedGroup.querySelector('path')) throw new Error('No drawn paths generated from traced artwork');
  g.appendChild(tracedGroup);
  svgElement.appendChild(g);

  const serializer = new XMLSerializer();
  const svg = serializer.serializeToString(svgElement);

  return { svg, width: svgW, height: svgH, ...(rescuedTrace ? { usedDetailRescue: true } : {}) };
}

export async function convertToSketchyDataResult(
  source: string | HTMLImageElement | ImageData,
  options: SketchyConvertOptions = {}
): Promise<{ dataUrl: string; width: number; height: number; usedDetailRescue?: boolean }> {
  const { fallbackSrc, svg, width, height, usedDetailRescue } = await convertToSketchySvg(source, options);
  return { dataUrl: fallbackSrc ?? `data:image/svg+xml;base64,${encodeSvgBase64(svg)}`, width, height, ...(usedDetailRescue === true ? { usedDetailRescue: true } : {}) };
}

export async function convertToSketchyDataUrl(
  source: string | HTMLImageElement | ImageData,
  options: SketchyConvertOptions = {}
): Promise<string> {
  return (await convertToSketchyDataResult(source, options)).dataUrl;
}
