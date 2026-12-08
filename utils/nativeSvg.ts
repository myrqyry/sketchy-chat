import type { SketchyImageResult } from '../types';
import {
  sanitizeSvgMarkup,
  svgMarkupToDataUrl,
} from './roughSvg';
import { renderImageInk } from './imageInkRenderer';
import type { ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

const MAX_SVG_BYTES = 512_000;

/** SVG originals should never be rasterized through VTracer just to make rough paths. */
export const isNativeSvgSource = (source: string): boolean =>
  /^data:image\/svg\+xml(?:;[^,]*)?,/i.test(source)
  || /\.svg(?:$|[?#])/i.test(source);

interface NativeSvgOptions {
  size?: number;
  vectorStyle?: 'classic' | 'noto';
  strokeWidth?: number;
  roughness?: number;
  bowing?: number;
  fillWeight?: number;
  outlineRegions?: boolean;
  roughOptions?: Partial<ImageRoughSettings>;
}

function parseDataSvg(url: string): string {
  const comma = url.indexOf(',');
  if (comma < 0) throw new Error('Invalid SVG data URI.');
  const content = url.slice(comma + 1);
  if (content.length > MAX_SVG_BYTES * 2) throw new Error('SVG exceeds 512 KB.');
  if (/;base64$/i.test(url.slice(0, comma))) {
    const binary = atob(content);
    return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
  }
  return decodeURIComponent(content);
}

export async function roughenNativeSvg(
  url: string,
  options: NativeSvgOptions,
  fetchReadable: (url: string) => Promise<Response>,
): Promise<SketchyImageResult> {
  let source: string;
  if (/^data:image\/svg\+xml/i.test(url)) source = parseDataSvg(url);
  else {
    const response = await fetchReadable(url);
    if (!response.ok) throw new Error('SVG source could not be fetched.');
    const announced = Number(response.headers?.get('content-length') ?? 0);
    if (announced > MAX_SVG_BYTES) throw new Error('SVG exceeds 512 KB.');
    source = await response.text();
  }
  if (new TextEncoder().encode(source).byteLength > MAX_SVG_BYTES) {
    throw new Error('SVG exceeds 512 KB.');
  }
  const safe = sanitizeSvgMarkup(source);
  const root = new DOMParser().parseFromString(safe, 'image/svg+xml').documentElement;
  const view = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const fromAttr = (name: string) => Number.parseFloat(root.getAttribute(name) ?? '');
  const sourceW = view.length === 4 && view[2] > 0 ? view[2] : fromAttr('width');
  const sourceH = view.length === 4 && view[3] > 0 ? view[3] : fromAttr('height');
  const max = Math.max(1, options.size ?? 32);
  const scale = Number.isFinite(sourceW) && sourceW > 0 && Number.isFinite(sourceH) && sourceH > 0
    ? Math.min(max / sourceW, max / sourceH) : 1;
  const width = scale === 1 && !(sourceW > 0) ? max : Math.max(1, Math.round(sourceW * scale));
  const height = scale === 1 && !(sourceH > 0) ? max : Math.max(1, Math.round(sourceH * scale));
  const roughSvg = renderImageInk(safe, options);
  return {
    dataUrl: svgMarkupToDataUrl(roughSvg),
    width,
    height,
    liveSketch: false,
  };
}
