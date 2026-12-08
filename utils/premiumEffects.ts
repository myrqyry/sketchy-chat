import gsap from 'gsap';
import type { MessageShape, PremiumStyle } from '../types';

/**
 * Draws a premium glow filter into SVG defs and returns its URL.
 */
export function drawGlowFilter(
  svg: SVGSVGElement,
  color: string,
  intensity: number,
): string {
  const filterId = `premium-glow-${Math.random().toString(36).slice(2, 8)}`;
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svg.prepend(defs);
  }

  const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  filter.setAttribute('id', filterId);
  filter.setAttribute('x', '-50%');
  filter.setAttribute('y', '-50%');
  filter.setAttribute('width', '200%');
  filter.setAttribute('height', '200%');

  const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
  blur.setAttribute('in', 'SourceGraphic');
  blur.setAttribute('stdDeviation', String(intensity * 8));
  filter.appendChild(blur);

  const merge = document.createElementNS('http://www.w3.org/2000/svg', 'feMerge');
  const mergeNode1 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
  mergeNode1.setAttribute('in', 'blur');
  const mergeNode2 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
  mergeNode2.setAttribute('in', 'SourceGraphic');
  merge.appendChild(mergeNode1);
  merge.appendChild(mergeNode2);
  filter.appendChild(merge);

  defs.appendChild(filter);
  return `url(#${filterId})`;
}

/**
 * Draws a gradient fill layer into the SVG.
 */
export function drawGradientFill(
  svg: SVGSVGElement,
  dims: { w: number; h: number },
  colors: string[],
  _padding: number,
): SVGLinearGradientElement | null {
  if (colors.length < 2) return null;

  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svg.prepend(defs);
  }

  const gradId = `premium-grad-${Math.random().toString(36).slice(2, 8)}`;
  const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
  gradient.setAttribute('id', gradId);
  gradient.setAttribute('x1', '0%');
  gradient.setAttribute('y1', '0%');
  gradient.setAttribute('x2', '100%');
  gradient.setAttribute('y2', '100%');

  colors.forEach((color, i) => {
    const stop = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop.setAttribute('offset', `${String((i / (colors.length - 1)) * 100)}%`);
    stop.setAttribute('stop-color', color);
    stop.classList.add('premium-grad-stop');
    gradient.appendChild(stop);
  });

  defs.appendChild(gradient);
  return gradient;
}

/**
 * Creates a group of hand-drawn particle shapes around the message perimeter.
 */
export function drawParticles(
  svg: SVGSVGElement,
  dims: { w: number; h: number },
  style: NonNullable<PremiumStyle['particles']>,
  seedBase: number,
  padding: number,
): SVGGElement | null {
  const count = Math.min(style.density, 12);
  if (count === 0 || style.shapes.length === 0) return null;

  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.classList.add('premium-particles');

  // Simple seeded random for positioning
  let s = seedBase;
  const rand = () => {
    s = (s * 16807 + 0) % 2147483647;
    return s / 2147483647;
  };

  for (let i = 0; i < count; i++) {
    const shape = style.shapes[i % style.shapes.length];
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5;
    const cx = dims.w / 2 + Math.cos(angle) * (dims.w / 2 + padding * 0.3);
    const cy = dims.h / 2 + Math.sin(angle) * (dims.h / 2 + padding * 0.3);
    const size = 4 + rand() * 6;

    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', getParticlePath(shape, size));
    el.setAttribute('transform', `translate(${String(cx)}, ${String(cy)})`);
    el.setAttribute('fill', style.color || 'currentColor');
    el.setAttribute('opacity', '0.7');
    el.classList.add('premium-particle');
    g.appendChild(el);
  }

  svg.appendChild(g);
  return g;
}

function getParticlePath(shape: string, size: number): string {
  const s = size;
  switch (shape) {
    case 'sparkle':
      return `M0,${String(-s)} L${String(s * 0.2)},${String(-s * 0.2)} L${String(s)},0 L${String(s * 0.2)},${String(s * 0.2)} L0,${String(s)} L${String(-s * 0.2)},${String(s * 0.2)} L${String(-s)},0 L${String(-s * 0.2)},${String(-s * 0.2)}Z`;
    case 'heart':
      return `M0,${String(s * 0.3)} C${String(-s * 0.5)},${String(-s * 0.3)} ${String(-s)},${String(s * 0.1)} 0,${String(s)} C${String(s)},${String(s * 0.1)} ${String(s * 0.5)},${String(-s * 0.3)} 0,${String(s * 0.3)}Z`;
    case 'star':
      return `M0,${String(-s)} L${String(s * 0.22)},${String(-s * 0.31)} L${String(s)},${String(-s * 0.31)} L${String(s * 0.36)},${String(s * 0.12)} L${String(s * 0.59)},${String(s)} L0,${String(s * 0.38)} L${String(-s * 0.59)},${String(s)} L${String(-s * 0.36)},${String(s * 0.12)} L${String(-s)},${String(-s * 0.31)} L${String(-s * 0.22)},${String(-s * 0.31)}Z`;
    case 'flame':
      return `M0,${String(-s)} C${String(s * 0.3)},${String(-s * 0.5)} ${String(s * 0.5)},${String(s * 0.2)} 0,${String(s)} C${String(-s * 0.5)},${String(s * 0.2)} ${String(-s * 0.3)},${String(-s * 0.5)} 0,${String(-s)}Z`;
    case 'snowflake':
      return `M0,${String(-s)} L0,${String(s)} M${String(-s)},0 L${String(s)},0 M${String(-s * 0.7)},${String(-s * 0.7)} L${String(s * 0.7)},${String(s * 0.7)} M${String(s * 0.7)},${String(-s * 0.7)} L${String(-s * 0.7)},${String(s * 0.7)}`;
    case 'note':
      return `M${String(-s * 0.3)},${String(s * 0.3)} A${String(s * 0.3)},${String(s * 0.3)} 0 1,1,${String(s * 0.3)},${String(s * 0.3)} L${String(s * 0.3)},${String(-s * 0.8)} L${String(-s * 0.3)},${String(-s * 0.5)}Z`;
    default:
      return `M0,${String(-s)} L${String(s)},0 L0,${String(s)} L${String(-s)},0Z`;
  }
}

/**
 * Starts a border morph interval that cycles through shapes.
 * Returns a cleanup function.
 */
export function startBorderMorph(
  shapes: MessageShape[],
  interval: number,
  onMorph: (shape: MessageShape) => void,
): () => void {
  if (shapes.length < 2) return () => {};
  let index = 0;
  const id = setInterval(() => {
    index = (index + 1) % shapes.length;
    onMorph(shapes[index]);
  }, interval * 1000);
  return () => { clearInterval(id); };
}

/**
 * Starts a fill color cycle animation between gradient stops.
 * Returns the GSAP tween.
 */
export function startFillCycle(
  gradientEl: SVGLinearGradientElement,
  colors: string[],
  speed: number,
): gsap.core.Tween | null {
  if (colors.length < 2 || !gradientEl) return null;

  const stops = gradientEl.querySelectorAll('.premium-grad-stop');
  if (stops.length < 2) return null;

  return gsap.to(
    { offset: 0 },
    {
      offset: 1,
      duration: speed,
      repeat: -1,
      ease: 'none',
      onUpdate(this: gsap.core.Tween) {
        const progress = this.progress();
        stops.forEach((stop, i) => {
          const base = i / (stops.length - 1);
          const shifted = (base + progress) % 1;
          stop.setAttribute('offset', `${String(shifted * 100)}%`);
        });
      },
    },
  );
}
