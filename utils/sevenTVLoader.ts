/**
 * Sketchy-only *presentation* of shared Chatbus 7TV v4 paint metadata.
 * Identity, GraphQL, validation, caching and invalidation live in Chatbus.
 */
import { clearSevenTvPaintV4Cache, fetchSevenTvPaintV4Detailed, type NamePaint, type NamePaintLayer } from '@myrqyry/chatbus';
import type { SevenTVPaint, SevenTVPaintVisualLayer } from '../types';

const rgba = (argb: number): string | undefined => {
  if (!Number.isInteger(argb) || argb < -0x80000000 || argb > 0xffffffff) return undefined;
  const color = argb >>> 0;
  return 'rgba(' + ((color >>> 16) & 255) + ', ' + ((color >>> 8) & 255) + ', ' +
    (color & 255) + ', ' + Number(((color >>> 24) / 255).toFixed(3)) + ')';
};
const percentage = (value: number): string =>
  String(Number((Math.max(-5, Math.min(5, value)) * 100).toFixed(3))) + '%';
const safeImage = (value: string): string | undefined => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && value.length <= 2048 ? 'url(' + JSON.stringify(url.href) + ')' : undefined;
  } catch { return undefined; }
};
const convert = (layer: NamePaintLayer): SevenTVPaintVisualLayer | null => {
  const opacity = Number.isFinite(layer.opacity) ? Math.max(0, Math.min(1, layer.opacity)) : 1;
  if (layer.kind === 'solid') {
    const color = rgba(layer.color);
    return color ? { color, opacity } : null;
  }
  if (layer.kind === 'image') {
    const image = safeImage(layer.url);
    return image ? { backgroundImage: image, opacity } : null;
  }
  const stops = layer.stops.slice(0, 32).flatMap(stop => {
    const color = rgba(stop.color);
    return color && Number.isFinite(stop.at) ? [color + ' ' + percentage(stop.at)] : [];
  });
  if (stops.length < 2) return null;
  const prefix = layer.repeating ? 'repeating-' : '';
  const head = layer.kind === 'linear'
    ? Math.max(-3600, Math.min(3600, layer.angle)) + 'deg'
    : layer.shape;
  const functionName = layer.kind === 'linear' ? 'linear-gradient' : 'radial-gradient';
  return { backgroundImage: prefix + functionName + '(' + head + ', ' + stops.join(', ') + ')', opacity };
};

export function sketchyNamePaint(paint: NamePaint): SevenTVPaint | null {
  const layers = (paint.layers ?? []).slice(0, 12)
    .map(convert).filter((layer): layer is SevenTVPaintVisualLayer => layer !== null);
  const shadows = (paint.shadows ?? []).slice(0, 8).flatMap(shadow => {
    const color = rgba(shadow.color);
    if (!color || ![shadow.xOffset, shadow.yOffset, shadow.radius].every(Number.isFinite)) return [];
    return ['drop-shadow(' + Math.max(-40, Math.min(40, shadow.xOffset)) + 'px ' +
      Math.max(-40, Math.min(40, shadow.yOffset)) + 'px ' +
      Math.max(0, Math.min(40, shadow.radius)) + 'px ' + color + ')'];
  });
  if (!layers.length && !shadows.length) return null;
  return { layers, ...(shadows.length ? { filter: shadows.join(' ') } : {}) };
}

export async function getSevenTVPaint(twitchUserId: string): Promise<SevenTVPaint | null> {
  const result = await fetchSevenTvPaintV4Detailed(twitchUserId);
  return result.ok && result.value ? sketchyNamePaint(result.value) : null;
}

/** Called on 7TV live invalidation, refresh and reconnect. */
export function clearSevenTVCache(): void {
  clearSevenTvPaintV4Cache();
}