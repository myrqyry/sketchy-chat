import { sanitizeSvgMarkup } from './roughSvg.ts';

export interface ArtworkStyle {
  /** Export dimensions in pixels, preserving source aspect ratio. */
  size: number;
  /** Width of existing contours and all generated rough outlines. */
  strokeWidth: number;
  /** Space around the icon as a percentage of its own viewBox extent. */
  padding: number;
  flip: 'none' | 'horizontal' | 'vertical' | 'both';
  rotation: 0 | 45 | 90 | 180 | 270 | 315;
}

export const DEFAULT_ARTWORK_STYLE: Readonly<ArtworkStyle> = Object.freeze({
  size: 64,
  strokeWidth: 1,
  padding: 0,
  flip: 'none',
  rotation: 0,
});
const ROTATIONS = [0, 45, 90, 180, 270, 315] as const;
const FLIPS = ['none', 'horizontal', 'vertical', 'both'] as const;
const SVG_NS = 'http://www.w3.org/2000/svg';

export function normalizeArtworkStyle(input: unknown): ArtworkStyle {
  const value = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Partial<Record<keyof ArtworkStyle, unknown>> : {};
  const result: ArtworkStyle = { ...DEFAULT_ARTWORK_STYLE };
  if (typeof value.size === 'number' && Number.isFinite(value.size) && value.size >= 8 && value.size <= 128)
    result.size = value.size;
  if (typeof value.strokeWidth === 'number' && Number.isFinite(value.strokeWidth) &&
      value.strokeWidth >= .5 && value.strokeWidth <= 80) result.strokeWidth = value.strokeWidth;
  if (typeof value.padding === 'number' && Number.isFinite(value.padding) &&
      value.padding >= 0 && value.padding <= 100) result.padding = value.padding;
  if (FLIPS.includes(value.flip as ArtworkStyle['flip'])) result.flip = value.flip as ArtworkStyle['flip'];
  if (ROTATIONS.includes(value.rotation as ArtworkStyle['rotation'])) result.rotation = value.rotation as ArtworkStyle['rotation'];
  return result;
}

function coordinates(svg: Element): [number, number, number, number] {
  const vb = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (vb?.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0)
    return [vb[0], vb[1], vb[2], vb[3]];
  const w = Number.parseFloat(svg.getAttribute('width') || '');
  const h = Number.parseFloat(svg.getAttribute('height') || '');
  if (!(w > 0 && h > 0) || w > 2048 || h > 2048)
    throw new Error('The SVG must provide a finite viewBox or width and height.');
  return [0, 0, w, h];
}

function fmt(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** Local SVG-only source styling; no raster conversion, external fetch or global side effects. */
export function applyArtworkStyle(svgMarkup: string, styleInput: ArtworkStyle): string {
  const style = normalizeArtworkStyle(styleInput);
  const doc = new DOMParser().parseFromString(sanitizeSvgMarkup(svgMarkup), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg' || svg.namespaceURI !== SVG_NS)
    throw new Error('Expected valid SVG source.');
  const [x, y, width, height] = coordinates(svg);
  if (width > 2048 || height > 2048) throw new Error('SVG viewBox exceeds the 2048-unit limit.');
  const xPad = width * style.padding / 100;
  const yPad = height * style.padding / 100;
  svg.setAttribute('viewBox',
    [fmt(x - xPad), fmt(y - yPad), fmt(width + 2 * xPad), fmt(height + 2 * yPad)].join(' '));
  svg.setAttribute('width', fmt(style.size));
  svg.setAttribute('height', fmt(style.size * height / width));

  if (style.strokeWidth !== 1) {
    for (const node of Array.from(svg.querySelectorAll('[stroke]'))) {
      if (node.getAttribute('stroke') !== 'none') node.setAttribute('stroke-width', fmt(style.strokeWidth));
    }
  }

  if (style.flip !== 'none' || style.rotation !== 0) {
    const group = doc.createElementNS(SVG_NS, 'g');
    const flipX = style.flip === 'horizontal' || style.flip === 'both' ? -1 : 1;
    const flipY = style.flip === 'vertical' || style.flip === 'both' ? -1 : 1;
    const cx = fmt(x + width / 2), cy = fmt(y + height / 2);
    const transform = `translate(${cx} ${cy}) rotate(${style.rotation}) scale(${flipX} ${flipY}) translate(-${cx} -${cy})`;
    group.setAttribute('transform',transform);
    group.setAttribute('data-roughifier-transform','');
    for (const child of Array.from(svg.children)) {
      if (['defs','title','desc','metadata'].includes(child.localName)) continue;
      group.appendChild(child);
    }
    svg.appendChild(group);
  }
  return sanitizeSvgMarkup(new XMLSerializer().serializeToString(svg));
}
