/**
 * SketchyEmote - Emote with hand-drawn reveal, wobble entry, and continuous boil
 *
 * Renders an emote image with a Rough.js SVG border frame. On mount the
 * container reveals left-to-right with a rotation wobble and paper-style
 * ease, the SVG border stroke-draws itself, and then a subtle rotation
 * jitter (boil) keeps the emote feeling hand-drawn.
 */

import React, { useRef, useCallback, useMemo, useState, memo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import rough from 'roughjs';
import { customEases } from '../utils/animations';
import type { EmoteLayer, SketchyImageResult, InkAtlas } from '../types';
import {AtlasArtwork} from './AtlasArtwork';
import { EmoteOverlayImages } from './EmoteOverlayStack';
import { FfzEmoteEffects } from './FfzEmoteEffects';
import { BttvEmoteEffects } from './BttvEmoteEffects';
import { FFZ_EFFECT_FLAGS } from '../utils/ffzModifiers';
import { fitSketchyDimensions, type ImageSizeFit } from '../utils/imageSizing';

interface SketchyEmoteProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  roughness?: number;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  animated?: boolean;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
  loading?: boolean;
  zIndex?: number;
  annotation?: string;
  animateScribble?: boolean;
  boilFrames?: string[];
  atlas?: InkAtlas;
  frameDurations?: number[];
  boilFrameDuration?: number;
  shadowEnabled?: boolean;
  /** Unconverted GIF/WebP source retains native playback. */
  liveSketch?: boolean;
  /** Dimensionless native fallback: fit the displayed image after it loads. */
  fitSourceDimensions?: boolean;
  sizeFit?: ImageSizeFit;
  /** Whether a static badge should show its Rough.js frame. */
  sketchFrame?: boolean;
  overlayLayers?: readonly EmoteLayer[];
  overlaySources?: Record<string, SketchyImageResult>;
  overlayLoading?: ReadonlySet<string>;
  ffzEffects?: number;
  /** BTTV w! is four-times wide; FFZ GrowX defaults to two-times. */
  wideScale?: number;
  bttvEffects?: number;
}

const ANIMATION_DURATION = 0.35;

const BORDER_FILL_STYLES = ['hachure', 'zigzag', 'cross-hatch'] as const;
interface PendingEmoteProps {
  alt: string;
  width: number;
  height: number;
  strokeColor: string;
  className: string;
  style?: React.CSSProperties;
  zIndex?: number;
  annotation?: string;
}

/** Keep the pencil mark visible until conversion settles, regardless of
 * animation length. A real failure is handled by the artwork pipeline. */
const PendingEmote: React.FC<PendingEmoteProps> = ({
  alt, width, height, strokeColor, className, style, zIndex, annotation,
}) => (
  <span
    data-emote-conversion-scribble=""
    data-annotate={annotation}
    className={`relative inline-block mx-1 align-middle ${className}`}
    style={{ width, height, verticalAlign: 'middle', overflow: 'hidden', zIndex, ...style }}
    role="img"
    aria-label={alt}
  >
    <svg viewBox="0 0 36 36" aria-hidden="true" focusable="false"
      className="sketch-emote-pending-art block w-full h-full"
      style={{ color: strokeColor }} preserveAspectRatio="xMidYMid meet">
      <path d="M7 17 C5 8 17 4 26 9 C34 15 29 27 19 29 C8 31 5 23 9 13 C13 5 27 8 28 19 C28 28 13 30 9 21 C6 14 16 10 22 13 C29 18 23 26 15 23" />
      <path d="M9 10 L24 26 M7 18 L17 28 M16 7 L28 19 M10 27 L27 9" />
      <path d="M6 16 Q11 6 22 7 Q32 8 30 19 Q29 29 18 30 Q8 29 7 21" />
    </svg>
  </span>
);

const SketchyEmote: React.FC<SketchyEmoteProps> = memo(({
  src,
  alt,
  width: reservedWidth,
  height: reservedHeight,
  roughness = 1.5,
  strokeColor = '#111',
  backgroundColor,
  strokeWidth = 1.2,
  animated = true,
  duration = ANIMATION_DURATION,
  className = '',
  style,
  loading = false,
  zIndex,
  annotation,
  animateScribble = false,
  boilFrames,
  atlas,
  frameDurations,
  boilFrameDuration = 0.15,
  shadowEnabled = false,
  liveSketch = false,
  fitSourceDimensions = false,
  sizeFit = 'contain',
  sketchFrame = false,
  overlayLayers,
  overlaySources,
  overlayLoading,
  ffzEffects = 0,
  wideScale,
  bttvEffects = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement|SVGSVGElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const boilRef = useRef<gsap.core.Tween | null>(null);
  const [imgError, setImgError] = useState(false);
  const [intrinsic, setIntrinsic] = useState<{src: string; width: number; height: number} | null>(null);
  const fitted = fitSourceDimensions && intrinsic?.src === src
    ? fitSketchyDimensions(intrinsic.width, intrinsic.height, sizeFit==='height'?reservedHeight:Math.max(reservedWidth, reservedHeight),sizeFit)
    : {width: reservedWidth, height: reservedHeight};
  const { width, height } = fitted;
  const measureSource = useCallback((image: HTMLImageElement) => {
    if (!fitSourceDimensions) return;
    const {naturalWidth, naturalHeight} = image;
    if (naturalWidth > 0 && naturalHeight > 0) {
      setIntrinsic(previous => previous?.src === src && previous.width === naturalWidth &&
        previous.height === naturalHeight ? previous : {src, width: naturalWidth, height: naturalHeight});
    }
  }, [fitSourceDimensions, src]);
  // A badge can already be loaded before the dimensionless result arrives.
  React.useEffect(() => {
    const image = imageRef.current;
    if (image instanceof HTMLImageElement && image.complete) measureSource(image);
  }, [measureSource, loading]);
  const growX = (ffzEffects & FFZ_EFFECT_FLAGS.growX) !== 0;
  const displayWidth = growX ? width * (wideScale ?? 2) : width;

  const emoteSeed = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < src.length; i++) {
      hash = ((hash << 5) - hash) + src.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) % 99999;
  }, [src]);

  const wobble = useMemo(() =>
    Math.min(3, Math.max(1, width / 20)),
  [width]);

  const borderShapeIdx = emoteSeed % 3;
  const borderFillStyle = BORDER_FILL_STYLES[emoteSeed % BORDER_FILL_STYLES.length];

  // Generate Rough.js border SVG
  const drawBorder = useCallback(() => {
    if (!svgRef.current || displayWidth < 4 || height < 4) return;

    const svg = svgRef.current;
    svg.setAttribute('viewBox', `0 0 ${String(displayWidth)} ${String(height)}`);
    svg.innerHTML = '';

    const margin = 2;
    const rc = rough.svg(svg);
    const borderRoughness = roughness + (emoteSeed % 5) * 0.15;
    const borderBowing = 1 + (emoteSeed % 7) * 0.1;

    if (shadowEnabled) {
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
      filter.setAttribute('id', `emoji-shadow-${String(emoteSeed)}`);
      filter.setAttribute('x', '-20%');
      filter.setAttribute('y', '-20%');
      filter.setAttribute('displayWidth', '140%');
      filter.setAttribute('height', '140%');
      const fds = document.createElementNS('http://www.w3.org/2000/svg', 'feDropShadow');
      fds.setAttribute('dx', '1');
      fds.setAttribute('dy', '1');
      fds.setAttribute('stdDeviation', '1');
      fds.setAttribute('flood-color', 'rgba(0,0,0,0.25)');
      filter.appendChild(fds);
      defs.appendChild(filter);
      svg.appendChild(defs);
    }

    const baseOpts = {
      roughness: borderRoughness,
      stroke: strokeColor,
      strokeWidth,
      fill: backgroundColor || 'transparent',
      fillStyle: borderFillStyle,
      hachureGap: 4,
      fillWeight: 0.8,
      seed: emoteSeed,
      bowing: borderBowing,
    };

    let shape: SVGSVGElement | SVGGElement;
    if (borderShapeIdx === 0) {
      shape = rc.rectangle(margin, margin, displayWidth - margin * 2, height - margin * 2, {
        ...baseOpts,
        roughness: borderRoughness + 0.3,
      });
    } else if (borderShapeIdx === 1) {
      const cx = displayWidth / 2;
      const cy = height / 2;
      const rx = (displayWidth - margin * 2) / 2;
      const ry = (height - margin * 2) / 2;
      shape = rc.polygon([
        [cx, cy - ry],
        [cx + rx, cy],
        [cx, cy + ry],
        [cx - rx, cy],
      ], baseOpts);
    } else {
      shape = rc.ellipse(displayWidth / 2, height / 2, displayWidth - margin * 2, height - margin * 2, baseOpts);
    }

    if (shadowEnabled) {
      shape.setAttribute('filter', `url(#emoji-shadow-${String(emoteSeed)})`);
    }

    svg.appendChild(shape);
  }, [displayWidth, height, roughness, strokeColor, strokeWidth, backgroundColor, emoteSeed, shadowEnabled, borderShapeIdx, borderFillStyle]);

  // Generate border on first render
  useGSAP(() => {
    if (!sketchFrame || width < 4 || height < 4) return;
    if (!svgRef.current) return;
    drawBorder();
    return () => {
      if (svgRef.current) svgRef.current.innerHTML = '';
    };
  }, { dependencies: [sketchFrame, drawBorder] });

  // Standalone still-art boil frames advance independently of entry
  // animation and the optional static line-boil setting.
  React.useEffect(() => {
    if (loading || atlas || !boilFrames || boilFrames.length < 2 || !(imageRef.current instanceof HTMLImageElement)) return;
    let timer: number | undefined;
    let index = 0;
    const advance = () => {
      index = (index + 1) % boilFrames.length;
      if (imageRef.current instanceof HTMLImageElement) imageRef.current.src = boilFrames[index];
      timer = window.setTimeout(advance,
        Math.max(10, frameDurations?.[index] ?? boilFrameDuration * 1000));
    };
    timer = window.setTimeout(advance,
      Math.max(10, frameDurations?.[0] ?? boilFrameDuration * 1000));
    return () => { window.clearTimeout(timer); };
  }, [loading, atlas, boilFrames, frameDurations, boilFrameDuration]);

  // Animation: paper-style entry reveal + continuous boil
  useGSAP(() => {
    if (!animated || !containerRef.current || !imageRef.current) return;

    const container = containerRef.current;
    const svg = svgRef.current;
    boilRef.current?.kill();

    gsap.set(container, { scaleX: 0, rotation: -wobble, transformOrigin: 'left' });

    const tl = gsap.timeline({
      delay: 0.05,
      onComplete: () => {
        gsap.set(container, { clearProps: 'transform' });
        if (animateScribble && !atlas && (!boilFrames || boilFrames.length < 2)) {
          // CORS-restricted images retain the native animation with subtle wobble.
          const boilIntensity = Math.min(1.5, Math.max(0.5, width / 32));
          boilRef.current = gsap.to(imageRef.current, {
            rotation: () => (Math.random() - 0.5) * boilIntensity,
            duration: boilFrameDuration,
            ease: 'none',
            yoyo: true,
            repeat: -1,
          });
        }
      },
    });

    // Main reveal — scaleX with rotation wobble using paper slide ease
    tl.to(container, {
      scaleX: 1, rotation: wobble * 0.5,
      duration: duration * 0.7,
      ease: customEases.paperSlide,
    })
    .to(container, {
      rotation: 0,
      duration: duration * 0.3,
      ease: 'sine.out',
    }, '-=0.1');

    // Rough.js returns a <g> containing many actual stroke paths, not a
    // single SVGGeometryElement. The old getTotalLength() guard on that group
    // never passed and left the entire border SVG at opacity: 0 forever.
    if (svg && sketchFrame) {
      gsap.set(svg, {opacity:1});
      const strokePaths = [...svg.querySelectorAll<SVGPathElement>('path')]
        .filter(path => path.getAttribute('stroke') !== 'none' &&
          path.getAttribute('stroke') !== null);
      for (const path of strokePaths) {
        const length = path.getTotalLength();
        if (length > 0 && Number.isFinite(length)) {
          gsap.set(path, {strokeDasharray:length,strokeDashoffset:length});
        }
      }
      if (strokePaths.length > 0) {
        tl.to(strokePaths, {
          strokeDashoffset:0,
          duration:duration * 0.85,
          stagger:0.012,
          ease:'power1.inOut',
        }, `-=${String(duration * 0.65)}`);
      }
      const fillPaths = svg.querySelectorAll('path[fill]:not([fill="none"])');
      if (fillPaths.length > 0) {
        gsap.set(fillPaths, {opacity:0});
        tl.to(fillPaths, {opacity:1,duration:duration*0.45,ease:'power1.out'},
          `-=${String(duration*0.15)}`);
      }
    }

    return () => {
      tl.kill();
      boilRef.current?.kill();
    };
  }, {
    dependencies: [animated, reservedWidth, duration, wobble, animateScribble, atlas, boilFrames, boilFrameDuration],
    scope: containerRef,
  });

  if (loading) {
    return (
      <PendingEmote
        key={src}
        alt={alt}
        width={displayWidth}
        height={height}
        strokeColor={strokeColor}
        className={className}
        style={style}
        zIndex={zIndex}
        annotation={annotation}
      />
    );
  }

  return (
    <span
      ref={containerRef}
      data-annotate={annotation}
      className={`relative inline-block mx-1 align-middle ${className}`}
      style={{
        width: displayWidth,
        height,
        overflow: 'hidden',
        transform: animated ? 'scaleX(0)' : undefined,
        transformOrigin: animated ? 'left' : undefined,
        verticalAlign: 'middle',
        zIndex,
        ...style,
        ...(fitSourceDimensions ? {
          width: displayWidth, height,
          ...(style?.maxHeight !== undefined && style.maxHeight !== 'none' ? {maxHeight: height} : {}),
        } : {}),
      }}
    >
      <FfzEmoteEffects flags={ffzEffects}>
      <BttvEmoteEffects flags={bttvEffects}>
      {atlas ? <AtlasArtwork atlas={atlas} durations={frameDurations} alt={alt}
        width={displayWidth} height={height} stretch={growX} artworkRef={imageRef}
        className="block" style={{width:displayWidth,height}}/> : <img
        ref={node=>{imageRef.current=node;}}
        data-unconverted-artwork={liveSketch ? true : undefined}
        src={src}
        alt={alt}
        width={displayWidth}
        height={height}
        className="block w-auto object-contain"
        style={{ height, ...(fitSourceDimensions ? {width:'100%'} : {}), ...(growX ? { width: '100%', objectFit: 'fill' as const } : {}) }}
        draggable={false}
        onLoad={event => { measureSource(event.currentTarget); }}
        onError={() => { setImgError(true); }}
      />}
      {overlayLayers && (
        <EmoteOverlayImages
          layers={overlayLayers}
          sources={overlaySources ?? {}}
          loading={overlayLoading ?? new Set<string>()}
        />
      )}
      </BttvEmoteEffects>
      </FfzEmoteEffects>
      {imgError && (
        <span
          className="absolute inset-0 flex items-center justify-center text-xs opacity-50"
          style={{ fontSize: Math.max(8, width * 0.3) }}
        >
          {alt || '?'}
        </span>
      )}
      {sketchFrame && (
        <svg
          ref={svgRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 2, opacity: animated ? 0 : 1 }}
        />
      )}
    </span>
  );
});

SketchyEmote.displayName = 'SketchyEmote';
export default SketchyEmote;
