import DOMPurify from 'dompurify';
import rough from 'roughjs';
import type { Options as RoughOptions } from 'roughjs/bin/core';

const MAX_SVG_LENGTH = 512_000;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Uwarp Icon Hub's fallback preset, which is the one selected for the Noto collection. */
export const NOTO_SVG_ROUGH_PRESET: Readonly<RoughOptions> = Object.freeze({
  roughness: 1,
  bowing: 3,
  seed: 0,
  fillStyle: 'hachure',
  fillWeight: 1.5,
  hachureAngle: -41,
  hachureGap: 1,
  curveStepCount: 20,
  curveFitting: 0.55,
  disableMultiStroke: false,
  disableMultiStrokeFill: false,
  simplification: 0,
  dashOffset: 3,
  dashGap: 3.5,
  zigzagOffset: 5,
  preserveVertices: true,
});

export const SOFT_SVG_ROUGH_PRESET: Readonly<RoughOptions> = Object.freeze({
  ...NOTO_SVG_ROUGH_PRESET,
  roughness: 1,
  bowing: 2,
  hachureAngle: 0,
  hachureGap: 3,
  curveStepCount: 8,
  curveFitting: 0.45,
  simplification: 0.25,
  preserveVertices: false,
});

export const BOLD_SVG_ROUGH_PRESET: Readonly<RoughOptions> = Object.freeze({
  ...NOTO_SVG_ROUGH_PRESET,
  roughness: 10,
  bowing: 3.5,
  seed: 2,
  fillStyle: 'cross-hatch',
  fillWeight: 2.5,
  hachureAngle: 20,
  hachureGap: 9.5,
  curveStepCount: 1,
  curveFitting: 0.2,
  simplification: 0.1,
  preserveVertices: false,
});

export const SVG_ROUGH_PRESETS = {
  noto: NOTO_SVG_ROUGH_PRESET,
  soft: SOFT_SVG_ROUGH_PRESET,
  bold: BOLD_SVG_ROUGH_PRESET,
} as const;

export type SvgRoughPreset = keyof typeof SVG_ROUGH_PRESETS;

function parseSvg(markup: string): SVGSVGElement {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.namespaceURI !== SVG_NS || root.localName !== 'svg' || doc.querySelector('parsererror')) {
    throw new Error('Please provide a valid SVG document.');
  }
  return root as unknown as SVGSVGElement;
}

/** SVG markup from local files/paste is untrusted. Allow only inert SVG and internal references. */
function sanitizeSvgElement(input: string, maxLength = MAX_SVG_LENGTH): SVGSVGElement {
  if (input.length > maxLength) throw new Error('SVG is too large (' + Math.round(maxLength / 1000) + ' KB limit).');
  const root = parseSvg(input.trim());
  const cleaned = DOMPurify.sanitize(root.outerHTML, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['foreignObject', 'script', 'style', 'image', 'iframe'],
  });
  const output = parseSvg(cleaned);
  for (const node of [output, ...Array.from(output.querySelectorAll('*'))]) {
    for (const attr of Array.from(node.attributes)) {
      const value = attr.value.trim();
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || (name.endsWith('href') && !value.startsWith('#')) ||
          /url\s*\(/i.test(value) && !/^url\(\s*['"]?#[\w.:-]+['"]?\s*\)$/i.test(value) &&
          !(/^style$/i.test(name) && !/url\(\s*['"]?(?:https?:|\/\/|data:)/i.test(value))) {
        node.removeAttributeNode(attr);
      }
    }
  }
  return output;
}

export function sanitizeSvgMarkup(input: string, maxLength = MAX_SVG_LENGTH): string {
  return new XMLSerializer().serializeToString(sanitizeSvgElement(input,maxLength));
}

/**
 * RoughSVG emits CSS custom-property references for per-shape fills.
 * Resolve the inherited local variables before exporting a portable SVG.
 */
export function normalizeExportedRoughSvg(input: string): string {
  const root = parseSvg(input);
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const attr of Array.from(node.attributes)) {
      if (!attr.value.includes('var(--rrf-')) continue;
      let ancestor: Element | null = node;
      let value = attr.value;
      for (const variable of ['--rrf-fill-color', '--rrf-fill-opacity']) {
        let replacement: string | undefined;
        ancestor = node;
        while (ancestor) {
          const style = ancestor.getAttribute('style') || '';
          const pattern = new RegExp('(?:^|;)\\s*' + variable + '\\s*:\\s*([^;]+)', 'i');
          const hit = style.match(pattern);
          if (hit) { replacement = hit[1].trim(); break; }
          ancestor = ancestor.parentElement;
        }
        if (replacement) {
          if (variable.endsWith('opacity') && Number.isFinite(Number(replacement))) {
            replacement = String(Number(replacement));
          }
          value = value.replaceAll(`var(${variable})`, replacement);
        }
      }
      node.setAttribute(attr.name, value);
    }
  }
  return sanitizeSvgMarkup(new XMLSerializer().serializeToString(root));
}

/** Standalone data URL useful for chat emote-style image layers and previews. */
export function svgMarkupToDataUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const PASSTHROUGH = new Set(['defs', 'title', 'desc', 'metadata', 'clipPath', 'mask', 'filter', 'pattern', 'symbol']);

function numberAttr(node: Element, name: string, fallback = 0): number {
  const num = Number.parseFloat(node.getAttribute(name) ?? '');
  return Number.isFinite(num) ? num : fallback;
}

function pointsAttr(value: string): [number, number][] {
  const values = value.match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
  if (values.length % 2 !== 0) throw new Error('Malformed SVG polygon coordinates.');
  const points: [number, number][] = [];
  for (let i = 0; i < values.length; i += 2) points.push([values[i], values[i + 1]]);
  return points;
}

interface InheritedPaint {
  fill: string;
  stroke: string | null;
  strokeWidth: number;
}

export interface SvgRoughRenderOptions {
  /** For small badges, hatch filled regions without adding an enclosing stroke. */
  outlineFilledShapes?: boolean;
}
/** Convert real SVG geometry with Rough.js, preserving transforms, palettes and local defs. */
export function convertSvgToRoughMarkup(source: string, options: RoughOptions = NOTO_SVG_ROUGH_PRESET, renderOptions: SvgRoughRenderOptions = {}): string {
  const input = sanitizeSvgElement(source);
  const output = input.ownerDocument.createElementNS(SVG_NS, 'svg');
  for (const name of ['viewBox', 'width', 'height', 'preserveAspectRatio']) {
    const value = input.getAttribute(name);
    if (value) output.setAttribute(name, value);
  }
  const rect = (input.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (rect.length === 4 && (rect[2] > 2048 || rect[3] > 2048)) {
    throw new Error('SVG viewBox exceeds the 2048-unit sketching limit.');
  }
  const renderer = rough.svg(output);
  let shapeCount = 0;
  const parentDoc = output.ownerDocument;

  const paintFor = (element: Element, inherited: InheritedPaint): InheritedPaint => ({
    fill: element.getAttribute('fill') || element.getAttribute('style')?.match(/(?:^|;)\s*fill\s*:\s*([^;]+)/i)?.[1]?.trim() || inherited.fill,
    stroke: element.getAttribute('stroke') ?? element.getAttribute('style')?.match(/(?:^|;)\s*stroke\s*:\s*([^;]+)/i)?.[1]?.trim() ?? inherited.stroke,
    strokeWidth: numberAttr(element, 'stroke-width', inherited.strokeWidth),
  });

  const walk = (element: Element, parent: Element, inherited: InheritedPaint): void => {
    if (PASSTHROUGH.has(element.localName)) {
      parent.appendChild(parentDoc.importNode(element, true));
      return;
    }
    const paint = paintFor(element, inherited);
    if (SHAPES.has(element.localName)) {
      shapeCount += 1;
      if (shapeCount > 250) throw new Error('SVG has too many vector shapes to sketch safely (250 limit).');
      const fill = paint.fill !== 'none' ? paint.fill : undefined;
      const stroke = renderOptions.outlineFilledShapes === false && fill ? 'none' : paint.stroke === 'none' ? 'none' : paint.stroke || fill || '#202020';
      const settings: RoughOptions = {
        ...options,
        fill,
        stroke,
        strokeWidth: paint.strokeWidth,
      };
      let result: SVGGElement;
      switch (element.localName) {
        case 'path':
          result = renderer.path(element.getAttribute('d') || '', settings);
          break;
        case 'rect':
          result = renderer.rectangle(numberAttr(element, 'x'), numberAttr(element, 'y'), numberAttr(element, 'width'), numberAttr(element, 'height'), settings);
          break;
        case 'circle':
          result = renderer.circle(numberAttr(element, 'cx'), numberAttr(element, 'cy'), numberAttr(element, 'r') * 2, settings);
          break;
        case 'ellipse':
          result = renderer.ellipse(numberAttr(element, 'cx'), numberAttr(element, 'cy'), numberAttr(element, 'rx') * 2, numberAttr(element, 'ry') * 2, settings);
          break;
        case 'line':
          result = renderer.line(numberAttr(element, 'x1'), numberAttr(element, 'y1'), numberAttr(element, 'x2'), numberAttr(element, 'y2'), settings);
          break;
        case 'polygon':
          result = renderer.polygon(pointsAttr(element.getAttribute('points') || ''), settings);
          break;
        default:
          result = renderer.linearPath(pointsAttr(element.getAttribute('points') || ''), settings);
      }
      const target = parentDoc.importNode(result, true);
      for (const attribute of ['transform', 'opacity', 'clip-path', 'mask', 'filter', 'fill-rule', 'stroke-linecap', 'stroke-linejoin']) {
        const value = element.getAttribute(attribute);
        if (value) target.setAttribute(attribute, value);
      }
      if (element.id) target.id = element.id;
      parent.appendChild(target);
      return;
    }
    // Groups carry transform/opacity/clip/masks, but do not get roughened as outlines.
    const group = parentDoc.createElementNS(SVG_NS, element.localName === 'g' ? 'g' : element.localName);
    for (const attribute of ['id', 'transform', 'opacity', 'clip-path', 'mask', 'filter', 'fill-rule', 'style']) {
      const value = element.getAttribute(attribute);
      if (value) group.setAttribute(attribute, value);
    }
    if (element.children.length) {
      for (const child of Array.from(element.children)) walk(child, group, paint);
    } else {
      // Text and other non-geometric SVG elements remain legible.
      parent.appendChild(parentDoc.importNode(element, true));
      return;
    }
    parent.appendChild(group);
  };
  const defaults: InheritedPaint = { fill: '#202020', stroke: null, strokeWidth: 1 };
  for (const element of Array.from(input.children)) walk(element, output, defaults);
  if (!shapeCount) throw new Error('SVG contains no supported vector shapes (paths, circles, rectangles, or lines).');
  // Dense dot/cross-hatch patterns can expand a tiny safe input into a much
  // larger vector document. Keep the 512 KB untrusted-input limit but allow
  // bounded, sanitized output (4 MB). Extremely dense dot fills can create
  // millions of SVG path commands; suggest raising the gap rather than freeze.
  const generated = new XMLSerializer().serializeToString(output);
  if (generated.length > 4_000_000) {
    throw new Error('Generated rough SVG exceeds 4 MB. Increase Hachure gap or choose a lighter fill style.');
  }
  return sanitizeSvgMarkup(generated, 4_000_000);
}
