import React, { useRef, useId, useEffect, useState, useMemo, memo } from 'react';
import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';
import { ScribbleBoxProps, FillStyle, MessageShape, getShapeContentInset } from '../types';
import { adjustBrightness, isDarkColor } from '../utils/colors';
import { buildArcMessagePath, buildCloudMessagePath, buildEllipseMessagePath, buildGemMessagePath, buildRoundedMessagePath } from '../utils/messageShapeGeometry';
import { buildContinuousMessageOutline } from '../utils/messageShapeOutline';
import { BubblePaintSurface } from './BubblePaintSurface';
import { applyOutlinePaint } from '../utils/paintOutline';

const EMPTY_DASH: number[] = [];

const drawCanvasShape = (
  rc: ReturnType<typeof rough.canvas>,
  x: number,
  y: number,
  w: number,
  h: number,
  options: Options,
  shape: MessageShape
) => {
  switch (shape) {
    case 'rounded':
      rc.path(
        buildRoundedMessagePath(x, y, w, h, typeof options.seed === 'number' ? options.seed : 0),
        { ...options, simplification: 0 }
      );
      break;
    case 'ellipse':
      rc.path(buildEllipseMessagePath(x, y, w, h), { ...options, simplification: 0 });
      break;
    case 'diamond':
      rc.path(buildGemMessagePath(x, y, w, h), { ...options, simplification: 0 });
      break;
    case 'cloud':
      rc.path(buildCloudMessagePath(x, y, w, h), { ...options, simplification: 0.35 });
      break;
    case 'arc':
      rc.path(buildArcMessagePath(x, y, w, h), { ...options, simplification: 0 });
      break;
    default:
      rc.rectangle(x, y, w, h, options);
  }
};

const CanvasScribbleBox: React.FC<ScribbleBoxProps> = memo(({
  children,
  className = '',
  roughness = 2,
  bowing = 1,
  fillStyle = 'hachure',
  fillWeight,
  hachureAngle = -41,
  hachureGap,
  strokeWidth = 2,
  seed = 0,
  disableMultiStroke = false,
  disableMultiStrokeFill = false,
  preserveVertices = false,
  strokeLineDash = EMPTY_DASH,
  strokeLineDashOffset = 0,
  fillShapeRoughnessGain = 0.8,
  curveStepCount,
  curveFitting,
  fillLineDash,
  fillLineDashOffset,
  simplification,
  dashOffset,
  dashGap,
  zigzagOffset,
  backgroundColor = 'rgba(255, 255, 255, 0.95)',
  strokeColor = '#222',
  outlineColorOverride,
  paint,
  fillColor,
  backdropOpacity = 0.6,
  messageShape = 'rectangle',
  padding = 4,
  maxWidth,
  minWidth,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement>(null);
  const outlineSvgRef=useRef<SVGSVGElement>(null);
  const paintId='sketchy-canvas-ink-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const outerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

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
    seed: seed || undefined,
    curveStepCount,
    curveFitting,
    fillLineDash: fillLineDash && fillLineDash.length > 0 ? fillLineDash : undefined,
    fillLineDashOffset: fillLineDashOffset || undefined,
    simplification,
    dashOffset,
    dashGap,
    zigzagOffset,
  }), [
    strokeColor, strokeWidth, roughness, bowing, fillStyle,
    fillWeight, hachureAngle, hachureGap, fillShapeRoughnessGain,
    disableMultiStroke, disableMultiStrokeFill, preserveVertices,
    strokeLineDash, strokeLineDashOffset, seed,
    curveStepCount, curveFitting,
    fillLineDash, fillLineDashOffset, simplification,
    dashOffset, dashGap, zigzagOffset,
  ]);

  useEffect(() => {
    if (!outerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width !== 0 && height !== 0) {
          setDimensions(prev => {
            const newW = Math.ceil(width);
            const newH = Math.ceil(height);
            if (newW === prev.w && newH === prev.h) return prev;
            return { w: newW, h: newH };
          });
        }
      }
    });
    observer.observe(outerRef.current);
    return () => { observer.disconnect(); };
  }, []);

  useEffect(() => {
    if (!canvasRef.current || dimensions.w === 0 || dimensions.h === 0) return;
    const canvas = canvasRef.current;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.w * dpr;
    canvas.height = dimensions.h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, dimensions.w, dimensions.h);

    const hasPaint = !!paint?.layers.length;
    const inkCanvas = inkCanvasRef.current;
    if (inkCanvas) {
      inkCanvas.width = dimensions.w * dpr;
      inkCanvas.height = dimensions.h * dpr;
    }
    const inkCtx = inkCanvas?.getContext('2d');
    if (inkCtx) {
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      inkCtx.clearRect(0, 0, dimensions.w, dimensions.h);
    }
    const rc = rough.canvas(canvas);
    const inkRc = hasPaint && inkCanvas && inkCtx ? rough.canvas(inkCanvas) : rc;
    const x = padding;
    const y = padding;
    const w = dimensions.w - padding * 2;
    const h = dimensions.h - padding * 2;
    const messageFill = fillColor || backgroundColor;

    const baseOptions = { ...roughOptions };
    const frameSeed = seed || (dimensions.w * 100 + dimensions.h);

    ctx.globalAlpha = backdropOpacity;
    drawCanvasShape(rc, x, y, w, h, {
      ...baseOptions,
      fill: messageFill,
      fillStyle: 'hachure',
      stroke: 'none',
      strokeWidth: 0,
      disableMultiStroke: true,
      disableMultiStrokeFill: true,
      seed: frameSeed,
    }, messageShape);

    if (fillStyle !== 'solid') {
      const textureContext = hasPaint && inkCtx ? inkCtx : ctx;
      textureContext.globalAlpha = 0.18;
      drawCanvasShape(inkRc, x, y, w, h, {
        ...baseOptions,
        fill: strokeColor,
        stroke: 'none',
        strokeWidth: Math.max(0.75, strokeWidth * 0.6),
        seed: frameSeed,
      }, messageShape);
    }

    ctx.globalAlpha = 1;
    if (inkCtx) inkCtx.globalAlpha = 1;
    const outlineStrokeWidth = Math.max(3.5, strokeWidth * 2.2);
    // One uninterrupted outline for the canvas/danmaku renderer, too.
    const continuousOutline = buildContinuousMessageOutline(
      rough.generator(), dimensions.w, dimensions.h, {
        ...baseOptions,
        fill: undefined,
        stroke: outlineColor,
        strokeWidth: outlineStrokeWidth,
        seed: frameSeed,
      }, messageShape, padding);
    const outlineSvg=outlineSvgRef.current;
    if(hasPaint && paint && outlineSvg){
      const outline=rough.svg(outlineSvg).draw(continuousOutline);
      outline.setAttribute('data-role','outline');
      outlineSvg.replaceChildren(outline);
      applyOutlinePaint(outline,paint,paintId,dimensions.w,dimensions.h,outlineColor);
    }else inkRc.draw(continuousOutline);
  }, [
    dimensions, roughOptions, backgroundColor, strokeColor, fillColor,
    backdropOpacity, messageShape, padding, seed, fillStyle, outlineColor,
    strokeWidth, paint, paintId,
  ]);

  const outerStyle = useMemo<React.CSSProperties>(() => {
    const s: React.CSSProperties = {};
    if (maxWidth) s.maxWidth = `min(100%, ${String(maxWidth)}px)`;
    else s.maxWidth = '100%';
    if (minWidth) s.minWidth = `min(100%, ${String(minWidth)}px)`;
    return s;
  }, [maxWidth, minWidth]);

  return (
    <div
      ref={outerRef}
      className={`relative inline-block ${className}`}
      style={outerStyle}
    >
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
        style={{ width: dimensions.w, height: dimensions.h }}
      />
      <BubblePaintSurface
        paint={paint} width={dimensions.w} height={dimensions.h}
        shape={messageShape} padding={padding} seed={seed || (dimensions.w * 100 + dimensions.h)}
        backgroundColor={fillColor || backgroundColor}
      />
      {!!paint?.layers.length && <canvas
        ref={inkCanvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
        style={{width: dimensions.w, height: dimensions.h}}
      />}
      {!!paint?.layers.length && <svg ref={outlineSvgRef}
        viewBox={`0 0 ${String(dimensions.w)} ${String(dimensions.h)}`}
        className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
        style={{width:dimensions.w,height:dimensions.h,overflow:'visible'}} aria-hidden="true"/>}
      <div
        className="relative z-10"
        style={{
          padding: (() => {
            const inset = getShapeContentInset(messageShape, dimensions.w, dimensions.h, padding);
            return `${String(inset.py)}px ${String(inset.px)}px`;
          })(),
          overflow: messageShape !== 'rectangle' ? 'hidden' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
});

CanvasScribbleBox.displayName = 'CanvasScribbleBox';
export default CanvasScribbleBox;
