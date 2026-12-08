import { convertSvgToRoughMarkup, NOTO_SVG_ROUGH_PRESET } from './roughSvg';
import type { ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

interface ImageInkOptions {
  vectorStyle?: 'classic' | 'noto';
  roughOptions?: Partial<ImageRoughSettings>;
  roughness?: number;
  fillWeight?: number;
  strokeWidth?: number;
  bowing?: number;
  seed?: number;
  outlineRegions?: boolean;
}

/** The only artwork renderer. Inputs are vector geometry, never original pixels.
 * Classic and Noto are explicit brush presets, not fallback renderers. */
export function renderImageInk(markup: string, options: ImageInkOptions): string {
  const classic = (options.vectorStyle ?? 'classic') === 'classic';
  const preset = classic ? {
    ...NOTO_SVG_ROUGH_PRESET, hachureAngle: 50, hachureGap: 3,
    bowing: 1, curveStepCount: 10, disableMultiStroke: true,
  } : NOTO_SVG_ROUGH_PRESET;
  const settings = {
    ...preset, ...(classic ? undefined : options.roughOptions),
    roughness: options.roughness ?? 1.6,
    fillWeight: options.fillWeight ?? 1,
    bowing: (classic ? undefined : options.roughOptions?.bowing) ?? options.bowing ?? preset.bowing,
    seed: (classic ? undefined : options.roughOptions?.seed) ?? options.seed ?? 42,
  };
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  // Use the same physical brush scale even when the native viewBox is 128
  // units and raster traces are generated at 48 units.
  const box = (doc.documentElement.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const min = box.length === 4 ? Math.min(box[2],box[3]) :
    Math.min(Number.parseFloat(doc.documentElement.getAttribute('width') ?? ''),
      Number.parseFloat(doc.documentElement.getAttribute('height') ?? ''));
  const unit = Number.isFinite(min) && min > 0 ? min / 48 : 1;
  const scaled = {
    ...settings,
    fillWeight: settings.fillWeight * unit,
    hachureGap: (settings.hachureGap ?? 1) * unit,
    dashOffset: (settings.dashOffset ?? 3) * unit,
    dashGap: (settings.dashGap ?? 3.5) * unit,
    zigzagOffset: (settings.zigzagOffset ?? 5) * unit,
    maxRandomnessOffset: 2 * unit,
  };
  for (const shape of Array.from(doc.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline'))) {
    if (!shape.hasAttribute('stroke-width')) {
      shape.setAttribute('stroke-width', String((options.strokeWidth ?? 1.2) * unit));
    }
    // Zero fill weight means outlines only, even in solid mode.
    if (settings.fillWeight === 0 && shape.getAttribute('fill') !== 'none') {
      const pigment = shape.getAttribute('fill');
      if (pigment !== null && pigment !== '' && !shape.hasAttribute('stroke')) shape.setAttribute('stroke', pigment);
      shape.setAttribute('fill', 'none');
    }
  }
  return convertSvgToRoughMarkup(new XMLSerializer().serializeToString(doc.documentElement), scaled, {
    outlineFilledShapes: options.outlineRegions !== false,
  });
}
