import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';

const NS = 'http://www.w3.org/2000/svg';
interface InkOptions {
  seed: number; count: number; roughness: number; bowing: number; intensity: number; ink: string; variation?: number;
}

export function resolveEventInkFrameCount(animated: boolean, intensity: number): number {
  return animated && intensity > 0 ? Math.max(2, Math.min(4, Math.round(intensity))) : 1;
}

/** Trusted authored source geometry only. Rough.js generates separate ink drawings
 * from the same path; the source never moves and no filter jitters the artwork. */
export function buildEventInkFrames(svg: SVGSVGElement, source: SVGGElement, config: InkOptions): SVGGElement[] {
  const rc = rough.svg(svg);
  const shapes = Array.from(source.children);
  const count = Math.max(1, Math.min(4, Math.floor(config.count)));
  const frames: SVGGElement[] = [];
  const read = (el: Element, key: string) => Number(el.getAttribute(key) ?? 0);
  for (let frame = 0; frame < count; frame++) {
    const group = document.createElementNS(NS, 'g');
    group.setAttribute('data-event-ink-frame', String(frame));
    if (frame > 0) group.style.visibility = 'hidden';
    shapes.forEach((shape, index) => {
      const fill = shape.getAttribute('fill') ?? 'none';
      const explicitStroke = shape.getAttribute('stroke');
      const stroke = explicitStroke === 'currentColor' ? config.ink : explicitStroke ?? (fill === 'none' ? config.ink : fill);
      const variation = Math.max(0, Math.min(10, config.variation ?? 5)) / 10;
      const hatch = shape.getAttribute('data-ink-hatch') === 'true';
      const width = Number(shape.getAttribute('stroke-width') ?? 1.2);
      const opt: Options = {
        seed: (config.seed + frame * 157 + index * 31) % 2147483646 + 1,
        roughness: Math.max(.7, Math.min(3.5, (config.roughness * .95 + config.intensity * .09) * (1 + (frame % 2 ? .13 : -.08) * variation))),
        bowing: Math.max(.2, Math.min(3, config.bowing)),
        stroke: stroke === 'none' ? 'none' : stroke,
        strokeWidth: width,
        fill: fill === 'none' ? undefined : fill === 'currentColor' ? config.ink : fill,
        fillStyle: hatch ? 'hachure' : 'solid',
        hachureAngle: -42, hachureGap: 3.8, fillWeight: .65,
        disableMultiStroke: false, preserveVertices: false,
      };
      const dash = shape.getAttribute('stroke-dasharray');
      if (dash !== null && dash !== "") opt.strokeLineDash = dash.split(/[ ,]+/).map(Number);
      let drawing: SVGGElement | undefined;
      if (shape.tagName === 'path') drawing = rc.path(shape.getAttribute('d') ?? '', opt);
      if (shape.tagName === 'circle') drawing = rc.circle(read(shape,'cx'), read(shape,'cy'), read(shape,'r') * 2,opt);
      if (shape.tagName === 'rect') drawing = rc.rectangle(read(shape,'x'), read(shape,'y'), read(shape,'width'), read(shape,'height'),opt);
      if (drawing) {
        const opacity = shape.getAttribute('opacity');
        if (opacity !== null && opacity !== "") drawing.setAttribute('opacity',opacity);
        group.append(drawing);
      }
    });
    frames.push(group);
  }
  return frames;
}
