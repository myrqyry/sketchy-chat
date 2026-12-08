import React, { useContext, useEffect, useRef, useState } from 'react';
import rough from 'roughjs';
import { SettingsThemeContext } from './SettingsPanel/SettingsThemeContext';
import { getControlPalette } from '../utils/controlColors';

const FALLBACK_STROKE = '#1a1a2e';

type SketchyCardProps = Omit<React.HTMLAttributes<HTMLElement>, 'children'> & {
  children: React.ReactNode;
  as?: 'div' | 'section';
  roughness?: number;
  strokeColor?: string;
  /** Surface used to choose a visible ink color when context is unavailable. */
  surfaceColor?: string;
  /** Disable the paper tint while keeping the rough ink outline. */
  transparent?: boolean;
};

/**
 * A content-sized card with a hand-inked outline. The fill is a faint paper
 * tint rather than a second Rough.js silhouette so dense controls stay legible.
 */
export const SketchyCard: React.FC<SketchyCardProps> = ({
  children,
  as = 'div',
  className = '',
  roughness = 1.6,
  strokeColor,
  surfaceColor,
  transparent = false,
  style,
  ...rest
}) => {
  const theme = useContext(SettingsThemeContext);
  const surface = surfaceColor ?? theme.surfaceColor ?? theme.backgroundColor;
  const effectiveStroke = getControlPalette(
    surface,
    theme.accentColor,
    theme.textColor,
    strokeColor ?? theme.strokeColor ?? FALLBACK_STROKE,
  ).outline;
  const containerRef = useRef<HTMLElement | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let frame = 0;
    const draw = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!svgRef.current || !containerRef.current) return;
        const svg = svgRef.current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;

        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);
        svg.appendChild(rc.rectangle(1.5, 1.5, width - 3, height - 3, {
          roughness,
          stroke: effectiveStroke,
          strokeWidth: 1.5,
          fill: 'transparent',
          seed,
        }));
      });
    };

    draw();
    if (typeof ResizeObserver === 'undefined') {
      return () => { cancelAnimationFrame(frame); };
    }
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [roughness, effectiveStroke, seed]);

  const shared = {
    ref: containerRef as React.Ref<HTMLElement>,
    className: `relative ${className}`.trim(),
    'data-sketchy-card': '',
    style: {
      borderRadius: '10px 12px 9px 11px',
      backgroundColor: transparent ? 'transparent' : 'color-mix(in srgb, currentColor 4%, transparent)',
      ...style,
    } as React.CSSProperties,
    ...rest,
  };

  return React.createElement(
    as,
    shared,
    <svg
      key="sketch-card-ink"
      ref={svgRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />,
    children,
  );
};