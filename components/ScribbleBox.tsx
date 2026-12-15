/**
 * ScribbleBox - Enhanced Sketchy Container Component
 * 
 * Full Rough.js Integration:
 * - All fill styles (hachure, solid, zigzag, cross-hatch, dots, dashed, zigzag-line)
 * - Complete roughness/bowing controls
 * - Hachure customization
 * - Stroke dash patterns
 * - Seed-based reproducibility
 * 
 * Full GSAP Integration:
 * - Multiple boil frames for hand-drawn animation
 * - Smooth path reveal animations
 * - Doodle animations (spin, bounce, pulse, float)
 * - Entry/exit animations
 */

import React, { useRef, useId, useReducer, useMemo, useEffect, useLayoutEffect, useState } from 'react';
import rough from 'roughjs';
import type { Drawable, Options } from 'roughjs/bin/core';
import type { RoughGenerator } from 'roughjs/bin/generator';
import type { RoughSVG } from 'roughjs/bin/svg';
import gsap from 'gsap';
import { 
  ScribbleBoxProps, 
  FillStyle, 
  DoodleStyle,
  MessageShape,
  PremiumStyle,
  getShapeContentInset,
} from '../types';
import { animateSketchyPath } from '../utils/animations';
import { decorativeBudget, observeDecorativeMotion } from '../utils/decorativeMotion';
import { debounce } from '../utils/debounce';
import { seededRandom } from '../utils/seededRandom';
import { adjustBrightness, isDarkColor } from '../utils/colors';
import { buildArcMessagePath, buildCloudMessagePath, buildEllipseMessagePath, buildGemMessagePath, buildRoundedMessagePath } from '../utils/messageShapeGeometry';
import { buildContinuousMessageOutline, buildMessageShapePath } from '../utils/messageShapeOutline';
import { BubblePaintSurface } from './BubblePaintSurface';
import {applyTailPaint} from '../utils/paintTail';
import { createMaterialLayer } from '../utils/printMaterials';
import {
  drawGlowFilter,
  drawGradientFill,
  drawParticles,
  startBorderMorph,
  startFillCycle,
} from '../utils/premiumEffects';

const EMPTY_DASH: number[] = [];

interface DoodleDrawer {
  (rc: RoughSVG, x: number, y: number, size: number, options: Options & {strokeWidth: number}, strokeColorParam: string): SVGElement;
}

// === STATIC DOODLE DRAWING FUNCTIONS ===
const STATIC_DOODLE_DRAWERS: Record<string, DoodleDrawer> = {
  // Heart shape
  heart: (rc, x, y, size, opt, strokeColorParam) => {
    const h = size, w = size;
    const path = `M ${String(x)} ${String(y + h/4)}
      C ${String(x)} ${String(y)} ${String(x + w/2)} ${String(y)} ${String(x + w/2)} ${String(y + h/4)}
      C ${String(x + w/2)} ${String(y)} ${String(x + w)} ${String(y)} ${String(x + w)} ${String(y + h/4)}
      Q ${String(x + w)} ${String(y + h/2)} ${String(x + w/2)} ${String(y + h)}
      Q ${String(x)} ${String(y + h/2)} ${String(x)} ${String(y + h/4)}`;
    const el = rc.path(path, { ...opt, fill: strokeColorParam, fillStyle: 'hachure' });
    el.classList.add('doodle-bounce');
    return el;
  },

  // Star shape
  star: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10 - Math.PI / 2;
      const r = i % 2 === 0 ? size / 2 : size / 4;
      points.push([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
    }
    const el = rc.polygon(points, { ...opt, fill: strokeColorParam, fillStyle: 'zigzag' });
    el.classList.add('doodle-spin');
    return el;
  },

  // Sparkle/cross
  sparkle: (rc, x, y, size, opt, strokeColorParam) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const s = size / 2;
    g.appendChild(rc.line(x - s, y, x + s, y, opt));
    g.appendChild(rc.line(x, y - s, x, y + s, opt));
    const s2 = s * 0.6;
    g.appendChild(rc.line(x - s2, y - s2, x + s2, y + s2, opt));
    g.appendChild(rc.line(x + s2, y - s2, x - s2, y + s2, opt));
    g.classList.add('doodle-twinkle');
    return g;
  },

  // Handwritten scribble
  scribble: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [];
    const half = size / 2;
    for (let i = 0; i < 8; i++) {
      const px = x - half + (i / 7) * size;
      const py = y + Math.sin(i * 1.6) * (size * 0.22);
      points.push([px, py]);
    }
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.appendChild(rc.curve(points, { ...opt, strokeWidth: opt.strokeWidth * 1.15 }));
    g.appendChild(rc.curve(points.map(([px, py]) => [px, py + 2]), { ...opt, strokeWidth: opt.strokeWidth * 0.7 }));
    g.classList.add('doodle-scribble');
    return g;
  },

  // Handwritten asterisk
  asterisk: (rc, x, y, size, opt, strokeColorParam) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const arm = size * 0.45;
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      const x2 = x + Math.cos(angle) * arm;
      const y2 = y + Math.sin(angle) * arm;
      g.appendChild(rc.line(x, y, x2, y2, { ...opt, strokeWidth: opt.strokeWidth * 1.1 }));
    }
    g.classList.add('doodle-asterisk');
    return g;
  },

  // Handwritten checkmark
  checkmark: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [
      [x - size * 0.5, y],
      [x - size * 0.15, y + size * 0.35],
      [x + size * 0.55, y - size * 0.4],
    ];
    const el = rc.linearPath(points, { ...opt, strokeWidth: opt.strokeWidth * 1.25 });
    el.classList.add('doodle-checkmark');
    return el;
  },

  // Handwritten underline stroke
  underline: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [
      [x - size * 0.6, y],
      [x - size * 0.2, y + size * 0.1],
      [x + size * 0.2, y - size * 0.08],
      [x + size * 0.6, y + size * 0.05],
    ];
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.appendChild(rc.curve(points, { ...opt, strokeWidth: opt.strokeWidth * 1.1 }));
    g.appendChild(rc.curve(points.map(([px, py]) => [px, py + 2]), { ...opt, strokeWidth: opt.strokeWidth * 0.6 }));
    g.classList.add('doodle-underline');
    return g;
  },

  // Arrow
  arrow: (rc, x, y, size, opt, strokeColorParam) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const len = size * 1.2;
    const seedValue = typeof opt.seed === 'number' ? opt.seed : 0;
    const pseudoRandom = Math.sin((seedValue + x + y + size) * 17.31) * 0.5 + 0.5;
    const angle = pseudoRandom * Math.PI * 2;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    g.appendChild(rc.line(x, y, x2, y2, { ...opt, strokeWidth: opt.strokeWidth * 1.5 }));
    const headLen = size * 0.3;
    g.appendChild(rc.line(x2, y2, x2 - headLen * Math.cos(angle - 0.5), y2 - headLen * Math.sin(angle - 0.5), opt));
    g.appendChild(rc.line(x2, y2, x2 - headLen * Math.cos(angle + 0.5), y2 - headLen * Math.sin(angle + 0.5), opt));
    g.classList.add('doodle-nudge');
    return g;
  },

  // Swirl
  swirl: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [];
    for (let i = 0; i < 25; i++) {
      const angle = 0.5 * i;
      const r = (size / 25) * i;
      points.push([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
    }
    const el = rc.curve(points, opt);
    el.classList.add('doodle-spin-slow');
    return el;
  },

  // Lightning bolt
  lightning: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [
      [x, y - size/2],
      [x - size/4, y - size/6],
      [x + size/6, y],
      [x - size/6, y + size/6],
      [x + size/4, y + size/2]
    ];
    const el = rc.linearPath(points, { ...opt, stroke: strokeColorParam, strokeWidth: opt.strokeWidth * 1.5 });
    el.classList.add('doodle-shake');
    return el;
  },

  // Bubble
  bubble: (rc, x, y, size, opt, strokeColorParam) => {
    const el = rc.circle(x, y, size, { 
      ...opt, 
      fill: 'transparent',
      stroke: strokeColorParam,
      fillStyle: 'hachure',
      strokeWidth: opt.strokeWidth * 0.5
    });
    el.classList.add('doodle-float');
    return el;
  },

  // Cloud shape using path for complex curves
  cloud: (rc, x, y, size, opt, strokeColorParam) => {
    const cloudPath = [
      `M ${String(x)} ${String(y + size/2)}`,
      `Q ${String(x - size/4)} ${String(y)} ${String(x)} ${String(y - size/4)}`,
      `Q ${String(x + size/4)} ${String(y - size/2)} ${String(x + size/2)} ${String(y - size/4)}`,
      `Q ${String(x + size)} ${String(y)} ${String(x + size/2)} ${String(y + size/4)}`,
      `Q ${String(x + size/4)} ${String(y + size/2)} ${String(x)} ${String(y + size/4)}`,
      `Q ${String(x - size/4)} ${String(y + size/2)} ${String(x - size/2)} ${String(y + size/4)}`,
      `Q ${String(x - size)} ${String(y)} ${String(x - size/2)} ${String(y - size/4)}`,
      `Q ${String(x - size/4)} ${String(y - size/2)} ${String(x)} ${String(y - size/4)}`,
      `Z`
    ].join(' ');
    const el = rc.path(cloudPath, { ...opt, fill: strokeColorParam, fillStyle: 'hachure' });
    el.classList.add('doodle-float-slow');
    return el;
  },

  // Diamond
  diamond: (rc, x, y, size, opt, strokeColorParam) => {
    const s = size / 2;
    const el = rc.polygon([
      [x, y - s],
      [x + s, y],
      [x, y + s],
      [x - s, y]
    ], { ...opt, fill: strokeColorParam, fillStyle: 'zigzag' });
    el.classList.add('doodle-pulse');
    return el;
  },

  // Music note
  music: (rc, x, y, size, opt, strokeColorParam) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    // Note head
    g.appendChild(rc.ellipse(x, y + size/3, size/3, size/4, { ...opt, fill: strokeColorParam, fillStyle: 'hachure' }));
    // Stem
    g.appendChild(rc.line(x + size/6, y + size/3, x + size/6, y - size/2, opt));
    // Flag using curve for smoother shape
    const flagPoints: [number, number][] = [
      [x + size/6, y - size/2],
      [x + size/2, y - size/4],
      [x + size/6, y - size/6]
    ];
    g.appendChild(rc.curve(flagPoints, { ...opt, simplification: 0.2 }));
    g.classList.add('doodle-bounce');
    return g;
  },

  // Decorative divider line
  divider: (rc, x, y, size, opt, strokeColorParam) => {
    const points: [number, number][] = [
      [x - size, y],
      [x - size * 0.5, y + size * 0.1],
      [x, y - size * 0.05],
      [x + size * 0.5, y + size * 0.08],
      [x + size, y],
    ];
    const el = rc.linearPath(points, { ...opt, strokeWidth: opt.strokeWidth * 1.5 });
    el.classList.add('doodle-fade');
    return el;
  }
};

// Generate a Rough *drawable* (geometry + options) via the RoughGenerator.
// Holding the drawable lets us re-draw the SAME hand-drawn geometry on later
// redraws (e.g. a color change) without Rough.js re-randomizing the sketch.
const generateMessageShape = (
  gen: RoughGenerator,
  width: number,
  height: number,
  options: Options,
  shape: MessageShape,
  shapePadding: number
): Drawable => {
  const x = shapePadding;
  const y = shapePadding;
  const w = width - shapePadding * 2;
  const h = height - shapePadding * 2;

  switch (shape) {
    case 'rounded':
      return gen.path(
        buildRoundedMessagePath(x, y, w, h, typeof options.seed === 'number' ? options.seed : 0),
        { ...options, simplification: 0 }
      );
    case 'ellipse':
      return gen.path(buildEllipseMessagePath(x, y, w, h), { ...options, simplification: 0 });
    case 'diamond':
      return gen.path(buildGemMessagePath(x, y, w, h), { ...options, simplification: 0 });
    case 'cloud':
      return gen.path(buildCloudMessagePath(x, y, w, h), { ...options, simplification: 0.35 });
    case 'arc':
      return gen.path(buildArcMessagePath(x, y, w, h), { ...options, simplification: 0 });
    case 'rectangle':
    default:
      return gen.rectangle(x, y, w, h, options);
  }
};

// Draw a cached drawable to a <g>, tagging it with a role so a later pure
// color change can re-apply stroke/fill attributes *in place* (no geometry
// regeneration, no GSAP animation restart).
const drawRoleDrawable = (rc: RoughSVG, drawable: Drawable, role: string): SVGGElement => {
  const g = rc.draw(drawable);
  g.setAttribute('data-role', role);
  return g;
};

const resolveStableSeed = (seed: number | undefined, width: number, height: number): number => {
  if (typeof seed === 'number' && Number.isInteger(seed) && seed > 0) return seed;
  return Math.max(1, width * 100 + height);
};

// Re-apply colors to an already-mounted frame <g> without touching its
// structure. This is what makes a theme/color slider update instantly while
// the running boil/doodle/reveal animations keep playing uninterrupted.
const applyColorsToFrame = (
  root: SVGGElement,
  colors: { outlineColor: string; strokeColor: string; messageFill: string }
): void => {
  root.querySelectorAll<SVGGElement>('[data-role]').forEach((g) => {
    const role = g.getAttribute('data-role');
    if (role === 'outline') {
      g.querySelectorAll('path').forEach((p) => { p.setAttribute('stroke', colors.outlineColor); });
    } else if (role === 'texture') {
      g.querySelectorAll('path').forEach((p) => { p.setAttribute('fill', colors.strokeColor); });
    } else if (role === 'base' || role === 'tail') {
      if (g.getAttribute('data-gradient') !== 'true') {
        g.querySelectorAll('path').forEach((p) => {
          if (role === 'tail') {
            if (p.closest('[data-role="outline"]')) return;
            if (p.getAttribute('stroke') !== 'none') p.setAttribute('stroke', colors.messageFill);
            else p.setAttribute('fill', colors.messageFill);
          } else p.setAttribute('fill', colors.messageFill);
        });
      }
    } else if (role === 'shadow') {
      g.querySelectorAll('path').forEach((p) => { p.setAttribute('fill', '#000000'); });
    } else if (role === 'doodle') {
      g.querySelectorAll('path').forEach((p) => {
        p.setAttribute('stroke', colors.strokeColor);
        p.setAttribute('fill', colors.strokeColor);
      });
    }
  });
};

// Get doodle types based on style — pure helper, no component closure
const getDoodleTypes = (style: DoodleStyle, count: number, seedBase = 0): string[] => {
  const playful = ['heart', 'star', 'sparkle', 'lightning', 'bubble'];
  const structural = ['arrow', 'swirl', 'scribble', 'asterisk', 'checkmark', 'underline', 'divider'];
  const decorative = ['music', 'cloud', 'diamond'];

  if (style === 'none') return [];
  if (style === 'hearts') return Array<string>(count).fill('heart');
  if (style === 'stars') return Array<string>(count).fill('star');
  if (style === 'sparkles') return Array<string>(count).fill('sparkle');
  if (style === 'arrows') return Array<string>(count).fill('arrow');
  if (style === 'swirls') return Array<string>(count).fill('swirl');
  if (style === 'scribbles') return Array<string>(count).fill('scribble');
  if (style === 'asterisks') return Array<string>(count).fill('asterisk');
  if (style === 'checkmarks') return Array<string>(count).fill('checkmark');
  if (style === 'underlines') return Array<string>(count).fill('underline');
  if (style === 'lightning') return Array<string>(count).fill('lightning');
  if (style === 'bubbles') return Array<string>(count).fill('bubble');
  if (style === 'music') return Array<string>(count).fill('music');
  if (style === 'clouds') return Array<string>(count).fill('cloud');
  if (style === 'dividers') return Array<string>(count).fill('divider');

  // Random mix: pick from mood groups for variety
  return Array.from({ length: count }, (_, index) => {
    const rng = Math.sin((seedBase + index + 1) * 999) * 0.5 + 0.5;
    // Rotate through groups: playful → structural → decorative
    const groupIndex = index % 3;
    const pool = groupIndex === 0 ? playful : groupIndex === 1 ? structural : decorative;
    return pool[Math.floor(rng * pool.length) % pool.length];
  });
};

const ScribbleBox: React.FC<ScribbleBoxProps> = ({
  children,
  className = '',

  // Rough.js Options - Core
  roughness = 2,
  bowing = 1,
  fillStyle = 'hachure',
  fillWeight,
  hachureAngle = -41,
  hachureGap,
  strokeWidth = 2,
  seed,
  disableMultiStroke = false,
  disableMultiStrokeFill = false,
  preserveVertices = false,

  // Rough.js Options - Stroke Dash
  strokeLineDash = EMPTY_DASH,
  strokeLineDashOffset = 0,
  fillShapeRoughnessGain = 0.8,

  // Rough.js - Curve settings
  curveStepCount,
  curveFitting,

  // Rough.js - Fill dash & simplification
  fillLineDash,
  fillLineDashOffset,
  simplification,

  // Rough.js - Fill style specific
  dashOffset,
  dashGap,
  zigzagOffset,

  // Colors
  backgroundColor = 'rgba(255, 255, 255, 0.95)',
  strokeColor = '#222',
  outlineColorOverride,
  paint,
  fillColor,
  backdropOpacity = 0.6,

  // Animation
  animated = false,
  deferReveal = false,
  animationPreset = 'paper-slide',
  boilIntensity = 3,
  boilFrequency = 0.5,
  animationSpeed = 1,
  variationIntensity = 5,  // 0-10: controls per-frame variation for natural hand-drawn feel

  // Doodles
  doodles = false,
  doodleStyle = 'random',
  doodleDensity = 2,

  // Layout
  padding = 4,
  borderRadius = 0,
  messageShape: baseMessageShape = 'rectangle',
  printMaterial = 'sketch',

  // Dimensions
  maxWidth,
  minWidth,
  maxHeight,

  // Effects
  showShadow = false,
  shadowIntensity = 5,
  showTail = false,
  tailPosition = 'left',

  // Premium
  premium,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // One-shot reveal belongs to a message's lifetime, not every Rough.js
  // geometry rebuild triggered by editing styling or resizing on mobile.
  const hasDrawnOnceRef = useRef(false);
  const animationRef = useRef<gsap.core.Timeline | null>(null);
  const boilRef = useRef<gsap.core.Tween | gsap.core.Timeline | null>(null);
  const decorativeCleanupRef = useRef<Array<() => void>>([]);
  const premiumAnimsRef = useRef<Array<{ kill: () => void } | (() => void)>>([]);
  const revealKeyRef = useRef<string>('');
  const paintId='sketchy-ink-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const geometryKeyRef = useRef<string>('');
  const dimensionsRef = useRef({ w: 0, h: 0 });
  const isDrawingRef = useRef(false);
  const [drawKey, forceDraw] = useReducer(x => x + 1, 0);
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

  // Shape cycling owns its clock independently of SVG geometry rebuilds.
  // Every active shape drives the same paper, ink, shadow and paint paths.
  const morphShapeKey = premium?.borderMorph?.shapes.join('|') ?? '';
  const morphShapes = useMemo(() => morphShapeKey === '' ? [] : morphShapeKey.split('|') as MessageShape[], [morphShapeKey]);
  const morphInterval = premium?.borderMorph?.interval ?? 0;
  const morphEnabled = morphShapes.length >= 2 && Number.isFinite(morphInterval) && morphInterval > 0;
  const [morphShape, setMorphShape] = useState<MessageShape | undefined>();
  const messageShape = morphEnabled
    ? (morphShape !== undefined && morphShapes.includes(morphShape) ? morphShape : morphShapes[0])
    : baseMessageShape;
  const premiumKey = JSON.stringify(premium ?? null);
  useEffect(() => {
    setMorphShape(morphEnabled ? morphShapes[0] : undefined);
    if (!morphEnabled) return;
    return startBorderMorph(morphShapes, Math.max(.05, morphInterval), shape => {
      if (!document.hidden && !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) setMorphShape(shape);
    });
  }, [morphShapes, morphInterval, morphEnabled]);


  // Stable string keys for array deps to prevent identity-triggered re-renders
  const strokeLineDashKey = strokeLineDash.join(',');
  const fillLineDashKey = (fillLineDash ?? []).join(',');

  // Memoize rough options for performance
  const roughOptions = useMemo(() => ({
    stroke: strokeColor,
    strokeWidth,
    roughness,
    bowing,
    fillStyle: fillStyle,
    fillWeight: fillWeight ?? strokeWidth / 2,
    hachureAngle,
    hachureGap: hachureGap ?? strokeWidth * 4,
    fillShapeRoughnessGain,
    disableMultiStroke,
    disableMultiStrokeFill,
    preserveVertices,
    strokeLineDash: strokeLineDash.length > 0 ? strokeLineDash : undefined,
    strokeLineDashOffset: strokeLineDashOffset || undefined,
    seed,
    // Curve settings
    curveStepCount,
    curveFitting,
    // Fill dash & simplification
    fillLineDash: fillLineDash && fillLineDash.length > 0 ? fillLineDash : undefined,
    fillLineDashOffset: fillLineDashOffset || undefined,
    simplification,
    // Fill style specific
    dashOffset,
    dashGap,
    zigzagOffset,
  }), [
    strokeColor, strokeWidth, roughness, bowing, fillStyle,
    fillWeight, hachureAngle, hachureGap, disableMultiStroke,
    disableMultiStrokeFill, preserveVertices,
    strokeLineDashKey, strokeLineDashOffset, fillShapeRoughnessGain, seed,
    curveStepCount, curveFitting,
    fillLineDashKey, fillLineDashOffset, simplification, dashOffset, dashGap, zigzagOffset
  ]);

  // Compute a higher-contrast outline color so the rough border reads as a
  // hand-drawn outline, not a faint template line. For dark themes, lift
  // the stroke color; for light themes, deepen it. Clamp so we never lose
  // the original hue entirely.
  const outlineColor = useMemo(() => {
    if (outlineColorOverride) return outlineColorOverride;
    try {
      const lift = isDarkColor(strokeColor) ? 55 : 0;
      const sink = isDarkColor(strokeColor) ? 0 : 55;
      return adjustBrightness(strokeColor, lift - sink);
    } catch {
      return strokeColor;
    }
  }, [strokeColor, outlineColorOverride]);

  // getDoodleTypes is defined at module scope above this component.

  // Measure + observe container size — writes to ref, no render cascade
  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const measure = () => {
      const w = Math.ceil(el.offsetWidth);
      const h = Math.ceil(el.offsetHeight);
      if (w !== dimensionsRef.current.w || h !== dimensionsRef.current.h) {
        const wasZero = dimensionsRef.current.w === 0 || dimensionsRef.current.h === 0;
        dimensionsRef.current = { w, h };
        setDimensions({ w, h });
        forceDraw();
      }
    };

    // Synchronous measurement ensures correct dimensions before first draw
    measure();

    // Debounce resize-driven redraws. Without this, fractional-pixel rounding
    // during GSAP entry/scale tweens fires the observer on every animation
    // frame, creating a redraw → kill-animations → restart feedback loop.
    const handleResize = debounce(() => {
      if (isDrawingRef.current) return;
      const newW = Math.ceil(el.offsetWidth);
      const newH = Math.ceil(el.offsetHeight);
      if (newW === dimensionsRef.current.w && newH === dimensionsRef.current.h) return;
      dimensionsRef.current = { w: newW, h: newH };
      setDimensions({ w: newW, h: newH });
      forceDraw();
    }, 80);

    const observer = new ResizeObserver(handleResize);

    observer.observe(el);
    return () => {
      observer.disconnect();
      handleResize.cancel();
    };
  }, []);

  useEffect(() => () => {
    decorativeCleanupRef.current.forEach(dispose => { dispose(); });
    decorativeCleanupRef.current = [];
    animationRef.current?.kill();
    boilRef.current?.kill();
    premiumAnimsRef.current.forEach(a => { if (typeof a === 'function') a(); else a?.kill(); });
    premiumAnimsRef.current = [];
    geometryKeyRef.current = '';
  }, []);

  // Draw SVG imperatively — reads dimensions from ref, no render cascade.
  // Using useEffect (not useLayoutEffect) so Rough.js SVG generation does not
  // block paint when many ScribbleBoxes mount simultaneously.
  useEffect(() => {
    if (!svgRef.current) return;
    const dims = dimensions;
    if (dims.w === 0 || dims.h === 0) return;
    
    isDrawingRef.current = true;
    try {
    const svg = svgRef.current;
    const rc = rough.svg(svg);
    const gen = rc.generator;

    // Geometry key — deliberately EXCLUDES colors. A pure color change
    // (strokeColor / backgroundColor / fillColor) must not tear down and
    // rebuild the SVG: that restarts every GSAP animation (reveal/boil/
    // doodle) and re-randomizes nothing useful (seed is already fixed).
    // On color-only changes we instead patch stroke/fill attributes in place.
    const geometryKey = [
      dims.w, dims.h, messageShape, padding, drawKey, premiumKey,
      roughOptions.roughness, roughOptions.bowing, roughOptions.strokeWidth,
      roughOptions.fillStyle, roughOptions.fillWeight, roughOptions.hachureAngle,
      roughOptions.hachureGap, roughOptions.fillShapeRoughnessGain,
      roughOptions.disableMultiStroke, roughOptions.disableMultiStrokeFill,
      roughOptions.preserveVertices, roughOptions.curveStepCount,
      roughOptions.curveFitting, roughOptions.simplification,
      roughOptions.dashOffset, roughOptions.dashGap, roughOptions.zigzagOffset,
      variationIntensity, doodles, doodleStyle, doodleDensity,
      showShadow, shadowIntensity, showTail, tailPosition,
      animated, deferReveal, boilIntensity, boilFrequency, animationSpeed, seed, !!paint?.layers.length,
      strokeLineDashKey, fillLineDashKey
    ].join('|');
    const geometryChanged = geometryKeyRef.current !== geometryKey;

    if (geometryChanged) {
    geometryKeyRef.current = geometryKey;

    decorativeCleanupRef.current.forEach(dispose => { dispose(); });
    decorativeCleanupRef.current = [];

    // Kill previous animations before redraw
    animationRef.current?.kill();
    boilRef.current?.kill();

    // Kill premium animations
    premiumAnimsRef.current.forEach((a) => {
      if (typeof a === 'function') a();
      else a?.kill();
    });
    premiumAnimsRef.current = [];

    // Clear existing content
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    // Keep paper and text fixed, but redraw the sketched fill texture and
    // outline together as paired ink frames (not a transform on the box).
    const frameCount = 1;
    // Match the frame count already derived from boilIntensity for sketchy emotes.
    const boilInkFrameCount = animated && boilIntensity > 0
      ? Math.max(2, Math.min(4, Math.round(boilIntensity)))
      : 1;
    const frames: SVGGElement[] = [];
    const boilInkFrames: SVGGElement[] = [];
    const baseSeed = resolveStableSeed(seed, dims.w, dims.h);
    
    // Draw a stable solid base first.
    // Without this, hachure/dots/cross-hatch styles can make the whole message box
    // look invisible on dark themes.
    
    // Variation helper: generates a random offset scaled by intensity (0-10)
    // Inspired by handwritten.js's 6 character variations per letter
    const vary = (base: number, range: number, frameIndex: number, propSalt = 0): number => {
      if (variationIntensity === 0) return base;
      // Use deterministic "random" based on frame index, base seed, and property salt
      const pseudoRandom = Math.sin(baseSeed * 1000 + frameIndex * 73 + propSalt * 137) * 0.5 + 0.5;
      const offset = (pseudoRandom - 0.5) * range * (variationIntensity / 10);
      return Math.max(0, base + offset);
    };

    // Create each frame
    for (let i = 0; i < frameCount; i++) {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute('data-frame', String(i));
      g.style.opacity = i === 0 ? '1' : '0';

      const frameSeed = baseSeed + i * 137;
      // Apply per-frame variation to roughness, bowing, and strokeWidth
      // This creates a more natural hand-drawn feel like handwritten.js
      const frameOptions = {
        ...roughOptions,
        fill: fillColor || backgroundColor,
        seed: frameSeed,
        roughness: vary(roughOptions.roughness, 1.5, i, 1),
        bowing: vary(roughOptions.bowing, 2, i, 2),
        strokeWidth: vary(roughOptions.strokeWidth, 1, i, 3),
      };

      // Draw per-frame shadow (uses configured fillStyle, no hardcoded solid)
      if (showShadow) {
        const shadowOffset = vary(shadowIntensity, 1.5, i, 99);
        const shadowG = document.createElementNS("http://www.w3.org/2000/svg", "g");
        shadowG.style.opacity = '0.12';
        shadowG.setAttribute('transform', `translate(${String(shadowOffset)}, ${String(shadowOffset)})`);
        const shadowOptions = {
          ...frameOptions,
          fill: '#000000',
          stroke: 'none',
          // Respect the chosen fillStyle for a proper sketchy shadow instead of lazy solid
          fillStyle: frameOptions.fillStyle || 'hachure',
        };
        const shadowDrawable = generateMessageShape(gen, dims.w, dims.h, shadowOptions, messageShape, padding);
        const shadow = drawRoleDrawable(rc, shadowDrawable, 'shadow');
        shadowG.appendChild(shadow);
        g.appendChild(shadowG);
      }

      // Draw a stable solid base first.
      // Without this, hachure/dots/cross-hatch styles can make the whole message box
      // look invisible on dark themes. Humanity has suffered enough.
      const messageFill = fillColor || backgroundColor;
      
      // A true SVG silhouette, not a Rough.js solid fill (whose perturbed
      // perimeter can drift away from the separately drawn continuous edge).
      const canonicalPath = buildMessageShapePath(dims.w, dims.h, messageShape, padding, baseSeed);
      if (!paint?.layers.length) {
        const baseShape = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        baseShape.setAttribute('data-role', 'base');
        const paper = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        paper.setAttribute('d', canonicalPath);
        paper.setAttribute('fill', messageFill);
        paper.setAttribute('stroke', 'none');
        baseShape.appendChild(paper);
        g.appendChild(baseShape);
      }
      
      // Keep the paper and text fixed; alternate both Rough.js texture and
      // outline while keeping their underlying silhouette identical.
      const boilingInk = animated && boilIntensity > 0;
      const drawTexture = (options: typeof frameOptions): SVGGElement | null => {
        if (options.fillStyle === 'solid') return null;
        const textureOptions = {
          ...options,
          // Rough.js 4.6 merges explicit undefined values over its defaults.
          // Dot fills call the ellipse generator and otherwise emit NaN paths.
          curveStepCount: options.curveStepCount ?? 9,
          curveFitting: options.curveFitting ?? 0.95,
          fill: strokeColor,
          stroke: 'none',
          strokeWidth: Math.max(0.75, options.strokeWidth * 0.6),
        };
        const drawable = gen.path(canonicalPath, {
          ...textureOptions,
          simplification: messageShape === 'cloud' ? 0.35 : 0,
        });
        const texture = drawRoleDrawable(rc, drawable, 'texture');
        texture.setAttribute('opacity', '0.18');
        return texture;
      };
      const firstInkFrame = boilingInk
        ? document.createElementNS('http://www.w3.org/2000/svg', 'g')
        : g;
      if (boilingInk) {
        firstInkFrame.setAttribute('data-boil-ink', '0');
        firstInkFrame.setAttribute('data-boil-shape', canonicalPath);
        g.appendChild(firstInkFrame);
        boilInkFrames.push(firstInkFrame);
      }
      const firstTexture = drawTexture(frameOptions);
      if (firstTexture) firstInkFrame.appendChild(firstTexture);

      // Draw the rough outline last so the message keeps its hand-drawn edge.
      // Use a thicker stroke than the user-configured strokeWidth so the outline
      // reads as a proper hand-drawn border instead of a faint template line.
      // outlineColor is a boosted-contrast version of strokeColor so the border
      // is visible even when the theme palette has low base/stroke contrast.
      const outlineStrokeWidth = Math.max(3.5, frameOptions.strokeWidth * 2.2);
      const outlineOptions = {
        ...frameOptions,
        fill: undefined,
        fillStyle: 'solid' as FillStyle,
        stroke: outlineColor,
        strokeWidth: outlineStrokeWidth,
      };

       const outlineDrawable = buildContinuousMessageOutline(gen, dims.w, dims.h, outlineOptions, messageShape, padding, baseSeed);
       const outlineShape = drawRoleDrawable(rc, outlineDrawable, 'outline');
       firstInkFrame.appendChild(outlineShape);

       if (boilingInk) {
         for (let inkIndex = 1; inkIndex < boilInkFrameCount; inkIndex++) {
           const variation = Math.max(0, Math.min(10, variationIntensity)) / 10;
           const alternateSeed = frameSeed + Math.round(inkIndex * 157 * variation);
           const alternateRoughness = outlineOptions.roughness
             * (1 + (inkIndex === 1 ? 0.12 : -0.12) * variation);
           const inkFrame = document.createElementNS('http://www.w3.org/2000/svg', 'g');
           inkFrame.setAttribute('data-boil-ink', String(inkIndex));
           inkFrame.setAttribute('data-boil-shape', canonicalPath);
           inkFrame.style.opacity = '0';
           inkFrame.style.visibility = 'hidden';
           const alternateTexture = drawTexture({
             ...frameOptions,
             seed: alternateSeed,
             roughness: alternateRoughness,
           });
           if (alternateTexture) inkFrame.appendChild(alternateTexture);
           const inkDrawable = buildContinuousMessageOutline(gen, dims.w, dims.h, {
             ...outlineOptions,
             seed: alternateSeed,
             roughness: alternateRoughness,
           }, messageShape, padding, baseSeed);
           inkFrame.appendChild(drawRoleDrawable(rc, inkDrawable, 'outline'));
           g.appendChild(inkFrame);
           boilInkFrames.push(inkFrame);
         }
       }

      // Draw tail
      if (showTail) {
        const tailW = 15;
        const tailH = 20;
        let tailPoints: [number, number][];
        
        if (tailPosition === 'left') {
          const tailY = dims.h / 2;
          tailPoints = [
            [padding, tailY - tailW / 2],
            [padding - tailH * 0.3, tailY - tailW * 0.3],
            [-tailH, tailY],
            [padding - tailH * 0.3, tailY + tailW * 0.3],
            [padding, tailY + tailW / 2],
          ];
        } else if (tailPosition === 'right') {
          const tailY = dims.h / 2;
          tailPoints = [
            [dims.w - padding, tailY - tailW / 2],
            [dims.w + tailH * 0.3, tailY - tailW * 0.3],
            [dims.w + tailH, tailY],
            [dims.w + tailH * 0.3, tailY + tailW * 0.3],
            [dims.w - padding, tailY + tailW / 2],
          ];
        } else {
          const tailX = dims.w / 3;
          tailPoints = [
            [tailX - tailW / 2, dims.h - padding],
            [tailX - tailW * 0.3, dims.h + tailH * 0.3],
            [tailX, dims.h + tailH],
            [tailX + tailW * 0.3, dims.h + tailH * 0.3],
            [tailX + tailW / 2, dims.h - padding],
          ];
        }
        
        const tailDrawable = gen.curve(tailPoints, { ...frameOptions, stroke: outlineColor, fill: fillColor || backgroundColor, ...(paint?.layers.length ? {fillStyle:'solid' as const} : {}) });
        const tail = drawRoleDrawable(rc, tailDrawable, 'tail');
        const tailOutline = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        tailOutline.setAttribute('data-role', 'outline');
        const paths = Array.from(tail.children);
        tailDrawable.sets.forEach((set, index) => {
          if (set.type === 'path' && paths[index]) tailOutline.appendChild(paths[index]);
        });
        if (paint?.layers.length) {
          const tailFill = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          tailFill.setAttribute('data-role','tail-fill');
          for(const node of Array.from(tail.childNodes)) tailFill.appendChild(node);
          tail.appendChild(tailFill);
        }
        if (tailOutline.childNodes.length > 0) tail.appendChild(tailOutline);
        g.appendChild(tail);
      }

       // Add doodles
       if (doodles && doodleStyle !== 'none') {
         const doodleTypes = getDoodleTypes(doodleStyle, doodleDensity, frameSeed);
         const doodleOptions = {
           stroke: strokeColor,
           strokeWidth: strokeWidth * 0.8,
           roughness: roughness * 0.8,
           bowing,
           disableMultiStroke,
           disableMultiStrokeFill,
           preserveVertices,
           strokeLineDash: strokeLineDash.length > 0 ? strokeLineDash : undefined,
           strokeLineDashOffset: strokeLineDashOffset,
           seed: frameSeed + 1000,
           // Curve settings
           curveStepCount,
           curveFitting,
           // Fill dash & simplification
           fillLineDash: fillLineDash && fillLineDash.length > 0 ? fillLineDash : undefined,
           fillLineDashOffset: fillLineDashOffset || undefined,
           simplification: 0.3,
           // Fill style specific
           dashOffset,
           dashGap,
           zigzagOffset,
         };

           doodleTypes.forEach((type, idx) => {
             const drawer = STATIC_DOODLE_DRAWERS[type];
             if (!drawer) return;
             let x = 0, y = 0;
             const doodleZone = 18;
             const minX = -doodleZone, maxX = dims.w + doodleZone;
             const minY = -doodleZone, maxY = dims.h + doodleZone;
             const size = vary(20, 8, i + idx, 50 + idx);

             // ~30% of doodles go inside the message, the rest around the perimeter
             const interiorRatio = 0.3;
             const isInterior = idx < Math.ceil(doodleTypes.length * interiorRatio);

             if (isInterior) {
               // Scatter inside, biased toward the text area (right side)
               const interiorMargin = 18;
               const pseudoX = Math.sin((frameSeed + idx * 47) * 999) * 0.5 + 0.5;
               const pseudoY = Math.sin((frameSeed + idx * 83 + 1) * 999) * 0.5 + 0.5;
               x = interiorMargin + pseudoX * (dims.w - interiorMargin * 2);
               y = interiorMargin + pseudoY * (dims.h - interiorMargin * 2);
             } else {
               // Walk full perimeter to place remaining doodles
               const rimIdx = idx - Math.ceil(doodleTypes.length * interiorRatio);
               const effectiveCount = doodleTypes.length - Math.ceil(doodleTypes.length * interiorRatio);
               const perimeter = 2 * (dims.w + dims.h);
               const step = perimeter / Math.max(effectiveCount, 1);
               const pos = (rimIdx * step + frameSeed % perimeter) % perimeter;
               
               if (pos < dims.w) { x = pos; y = minY; }
               else if (pos < dims.w + dims.h) { x = maxX; y = pos - dims.w; }
               else if (pos < 2 * dims.w + dims.h) { x = dims.w - (pos - dims.w - dims.h); y = maxY; }
               else { x = minX; y = dims.h - (pos - 2 * dims.w - dims.h); }
             }

             const doodle = drawer(rc, x, y, size, doodleOptions, strokeColor);
             doodle.setAttribute('data-role', 'doodle');
             g.appendChild(doodle);
          });
      }

      svg.appendChild(g);
      frames.push(g);
    }

    // === Premium Effects ===
    if (premium) {
      const svgEl = svgRef.current;
      const outlineGroup = svg.querySelector('g[data-frame="0"]');
      
      // Glow filter
      if (premium.glow && svgEl && outlineGroup) {
        const filterUrl = drawGlowFilter(svgEl, premium.glow.color, premium.glow.intensity);
        outlineGroup.setAttribute('filter', filterUrl);

        if (premium.glow.pulse) {
          const pulseTween = gsap.to(outlineGroup, {
            opacity: 0.5,
            duration: premium.glow.pulseSpeed,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
          premiumAnimsRef.current.push(pulseTween);
        }
      }

      // Gradient fill
      if (premium.fill && svgEl && !paint?.layers.length) {
        const gradient = drawGradientFill(svgEl, { w: dims.w, h: dims.h }, premium.fill.colors, padding);
        if (gradient) {
          const baseShapeG = svg.querySelector('g[data-frame="0"] > [data-role="base"]');
          const paper = baseShapeG?.querySelector(':scope > path');
          if (baseShapeG && paper) {
            paper.setAttribute('fill', `url(#${gradient.getAttribute('id')})`);
            baseShapeG.setAttribute('data-gradient', 'true');
          }
          if (premium.fill.type === 'cycle') {
            const cycleTween = startFillCycle(gradient, premium.fill.colors, premium.fill.speed);
            if (cycleTween) premiumAnimsRef.current.push(cycleTween);
          }
        }
      }

      // Particles
      if (premium.particles && svgEl) {
        drawParticles(svgEl, { w: dims.w, h: dims.h }, premium.particles, baseSeed, padding);
      }


    }

    // === GSAP ANIMATIONS ===
    // Geometry may rebuild when settings or message dimensions change.
    // Such edits must not trigger another one-shot entry drawing.
    const shouldReveal = animated && !deferReveal && !hasDrawnOnceRef.current &&
      !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if(!deferReveal)hasDrawnOnceRef.current = true;
    const revealDuration = 0.6 / animationSpeed;

    if (shouldReveal) {
      // Only reveal the first boil frame. Alternate frames are already fully
      // rendered and should stay hidden until the entry drawing completes.
      // Revealing every frame makes the border visibly draw itself once per
      // boil frame (e.g. three times at the default intensity).
      const revealFrame = frames[0];
      const paths = Array.from(revealFrame?.querySelectorAll('path') ?? [])
        .filter(path => !path.closest('[data-boil-ink]:not([data-boil-ink="0"])'));
      
      paths.forEach((p, index) => {
        const hasStroke = p.getAttribute('stroke') && p.getAttribute('stroke') !== 'none';
        if (hasStroke) {
          animateSketchyPath(p, revealDuration);
        } else {
          gsap.fromTo(p,
            { autoAlpha: 0, scale: 0.9, transformOrigin: 'center center' },
            { autoAlpha: 1, scale: 1, duration: revealDuration * 0.8, delay: index * 0.02, ease: 'power2.out' }
          );
        }
      });
    }

    // Wait for the one-shot path reveal before cycling the alternate ink.
    if (boilInkFrames.length > 1 && gsap.effects.sketchyBoil) {
      boilRef.current?.kill();
      const spread = Math.max(0, Math.min(1, (boilFrequency - 0.5) / 5.5));
      const speedMod = 1 + (seededRandom(`${String(baseSeed)}-ink-speed`) - 0.5) * spread;
      boilRef.current = gsap.effects.sketchyBoil(boilInkFrames, {
        intensity: boilIntensity,
        speed: animationSpeed * speedMod,
        isFrames: true,
      });
      const timeline = boilRef.current;
      timeline?.delay(shouldReveal ? revealDuration : 0);
      const host = outerRef.current;
      if (host && timeline && typeof timeline.timeScale === 'function' && typeof timeline.pause === 'function') {
        decorativeCleanupRef.current.push(decorativeBudget.add(timeline));
        decorativeCleanupRef.current.push(observeDecorativeMotion(host, {
          pause: () => timeline.pause(),
          resume: () => timeline.resume(),
          staticPose: () => {
            timeline.seek(0);
            gsap.set(boilInkFrames, { autoAlpha: 0 });
            gsap.set(boilInkFrames[0], { autoAlpha: 1 });
          },
        }));
      }
    }

    // Doodle animations
    if (animated && doodles) {
      if (animationRef.current) {
        animationRef.current.kill();
        animationRef.current = null;
      }
      const q = gsap.utils.selector(svg);
      const doodleTimeline = gsap.timeline({ repeat: -1 });

      doodleTimeline
        .addLabel('loop-start')
        .to(q('.doodle-spin'), {
          rotation: 360,
          duration: 2.2,
          ease: 'none',
          transformOrigin: '50% 50%'
        }, 'loop-start')
        .to(q('.doodle-spin-slow'), {
          rotation: -360,
          duration: 6,
          ease: 'none',
          transformOrigin: '50% 50%'
        }, 'loop-start')
        .to(q('.doodle-bounce, .doodle-checkmark'), {
          y: '-=8',
          duration: 0.85,
          yoyo: true,
          repeat: 1,
          ease: 'sine.inOut',
          stagger: { each: 0.08, from: 'random' as const }
        }, 'loop-start')
        .to(q('.doodle-pulse, .doodle-asterisk'), {
          scale: 1.25,
          duration: 0.6,
          yoyo: true,
          repeat: 1,
          ease: 'power1.inOut',
          transformOrigin: '50% 50%'
        }, 'loop-start+=0.05')
        .to(q('.doodle-nudge'), {
          x: '+=5',
          duration: 0.4,
          yoyo: true,
          repeat: 1,
          ease: 'power2.inOut'
        }, 'loop-start+=0.08')
        .to(q('.doodle-float, .doodle-float-slow'), {
          keyframes: [
            { y: '-=6', x: '+=2', duration: 0.8 },
            { y: '-=4', x: '-=1', duration: 0.7 },
            { y: '+=6', x: '-=1', duration: 0.8 },
          ],
          ease: 'sine.inOut',
          stagger: { each: 0.12, from: 'random' as const }
        }, 'loop-start')
        .to(q('.doodle-shake'), {
          keyframes: [
            { x: '+=2', rotation: 4, duration: 0.12 },
            { x: '-=4', rotation: -4, duration: 0.12 },
            { x: '+=2', rotation: 0, duration: 0.12 },
          ],
          ease: 'none',
          stagger: { each: 0.05, from: 'random' as const }
        }, 'loop-start+=0.12')
        .to(q('.doodle-twinkle, .doodle-underline, .doodle-scribble'), {
          opacity: 0.35,
          duration: 0.5,
          yoyo: true,
          repeat: 1,
          ease: 'power1.inOut',
          stagger: { each: 0.1, from: 'random' as const }
        }, 'loop-start+=0.1')
        .addLabel('loop-end');

      animationRef.current = doodleTimeline;
      if (outerRef.current) {
        decorativeCleanupRef.current.push(decorativeBudget.add(doodleTimeline));
        decorativeCleanupRef.current.push(observeDecorativeMotion(outerRef.current, {
          pause: () => doodleTimeline.pause(),
          resume: () => doodleTimeline.resume(),
          staticPose: () => { doodleTimeline.seek(0); },
        }));
      }
    }
    } else {
      // Pure color change: re-apply stroke/fill to the existing, mounted
      // frame groups. Geometry is untouched and every running GSAP
      // animation (reveal/boil/doodle) keeps playing uninterrupted.
      const messageFill = fillColor || backgroundColor;
      const frames = Array.from(svg.querySelectorAll<SVGGElement>('g[data-frame]'));
      frames.forEach((f) => { applyColorsToFrame(f, { outlineColor, strokeColor, messageFill }); });
    }
    // The static surface is separate from paired boil frames and never touches text or emotes.
    svg.querySelectorAll('[data-role="texture"]').forEach(texture => { texture.setAttribute('opacity', printMaterial === 'sketch' ? '0.18' : '0.055'); });
    const frame = svg.querySelector('g[data-frame="0"]');
    if (frame) {
      const materialSeed = resolveStableSeed(seed, dims.w, dims.h);
      const path = buildMessageShapePath(dims.w, dims.h, messageShape, padding, materialSeed);
      const materialKey = JSON.stringify([printMaterial, path, strokeColor, fillColor || backgroundColor, materialSeed]);
      const previous = frame.querySelector('[data-print-material]');
      if (previous?.getAttribute('data-material-key') !== materialKey) {
        previous?.remove();
        const layer = createMaterialLayer(printMaterial, path, paintId + '-material', strokeColor, fillColor || backgroundColor, materialSeed);
        if (layer) {
          layer.setAttribute('data-material-key', materialKey);
          const base = frame.querySelector(':scope > [data-role="base"]');
          if (base) base.after(layer);
          else frame.prepend(layer);
        }
      }
    }
    if(paint?.layers.length){
      Array.from(svg.querySelectorAll<SVGGElement>('[data-role="tail-fill"]')).forEach((tail,index)=>{
        applyTailPaint(tail,paint,paintId+'-tail-'+String(index),dims.w,dims.h,fillColor || backgroundColor);
      });
    }
    } finally {
      isDrawingRef.current = false;
    }
  }, [
    roughOptions, backgroundColor, fillColor, animated, deferReveal, boilIntensity, boilFrequency,
    animationSpeed, variationIntensity, doodles, doodleStyle, doodleDensity,
    showShadow, shadowIntensity, showTail, tailPosition, padding, seed,
    strokeColor, messageShape, drawKey, dimensions,
    outlineColor, premium, premiumKey, paint, paintId, printMaterial,
    strokeLineDashKey, fillLineDashKey,
    strokeWidth, roughness, bowing,
    disableMultiStroke, disableMultiStrokeFill, preserveVertices,
    strokeLineDashOffset, curveStepCount, curveFitting,
    fillLineDashOffset, simplification, dashOffset, dashGap, zigzagOffset
  ]);

  // Calculate container styles with dimension constraints
  // Note: maxWidth is intentionally NOT in containerStyles — it's applied via outerStyle
  // on the outermost div. Adding it here would create double-constraint with the outer wrapper.
  const containerStyles = useMemo(() => {
    const shapes = morphEnabled ? morphShapes : [messageShape];
    const inset = shapes.reduce((largest, shape) => {
      const next = getShapeContentInset(shape, dimensions.w, dimensions.h, padding);
      return { px: Math.max(largest.px, next.px), py: Math.max(largest.py, next.py) };
    }, { px: 0, py: 0 });
    const styles: React.CSSProperties = {
      padding: `${String(inset.py)}px ${String(inset.px)}px`,
    };

    if (minWidth !== undefined) {
      styles.minWidth = `min(100%, ${String(minWidth)}px)`;
    }
    if (maxHeight !== undefined) {
      styles.maxHeight = `${String(maxHeight)}px`;
      styles.overflow = 'hidden';
    } else if (shapes.some(shape => shape !== 'rectangle')) {
      styles.overflow = 'hidden';
    }
    
    return styles;
  }, [padding, minWidth, maxHeight, dimensions, messageShape, morphEnabled, morphShapes]);

  const outerStyle = useMemo<React.CSSProperties>(() => {
    const s: React.CSSProperties = {};
    if (maxWidth !== undefined && Number.isFinite(maxWidth)) {
      s.maxWidth = `min(100%, ${String(maxWidth)}px)`;
    } else {
      s.maxWidth = '100%';
    }
    return s;
  }, [maxWidth]);

  return (
    <div 
      ref={outerRef}
      className={`relative inline-block ${className}`}
      style={outerStyle}
    >
      <BubblePaintSurface
        paint={paint} width={dimensions.w} height={dimensions.h}
        shape={messageShape} padding={padding}
        seed={resolveStableSeed(seed, dimensions.w, dimensions.h)}
        backgroundColor={fillColor || backgroundColor}
      />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${String(dimensions.w)} ${String(dimensions.h)}`}
        className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
        style={{ overflow: 'visible' }}
      />
      <div
        ref={containerRef}
        className="relative z-10"
        style={containerStyles}
      >
        {children}
      </div>
    </div>
  );
};

export default ScribbleBox;
