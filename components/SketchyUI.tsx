/**
 * Sketchy UI Components
 * 
 * Beautiful hand-drawn form elements using Rough.js
 * Includes: SketchyInput, SketchySlider, SketchyCheckbox, SketchySelect, SketchyButton
 */

import React, { useRef, useEffect, useState, useCallback, useMemo, useContext, useId } from 'react';
import rough from 'roughjs';
import { annotate } from 'rough-notation';
import { SettingsThemeContext } from './SettingsPanel/SettingsThemeContext';
import { getSliderPalette } from '../utils/sliderColors';
import { getControlPalette } from '../utils/controlColors';

// === SHARED TYPES ===
interface SketchyBaseProps {
  roughness?: number;
  strokeColor?: string;
  fillColor?: string;
  textColor?: string;
  className?: string;
}

// Resolve color: explicit prop > context > hardcoded default
const FALLBACK_STROKE = '#1a1a2e';
const useResolvedColors = (strokeColor?: string, textColor?: string) => {
  const ctx = useContext(SettingsThemeContext);
  return {
    effectiveStroke: strokeColor ?? ctx.strokeColor ?? FALLBACK_STROKE,
    effectiveText: textColor ?? ctx.textColor ?? strokeColor ?? FALLBACK_STROKE,
  };
};

// === SKETCHY INPUT ===
interface SketchyInputProps extends SketchyBaseProps {
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  type?: 'text' | 'number' | 'password';
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  id?: string;
  compact?: boolean;
  [dataAttribute: `data-${string}`]: string | number | undefined;
}

export const SketchyInput: React.FC<SketchyInputProps> = ({
  value,
  onChange,
  hint = '',
  type = 'text',
  disabled = false,
  min,
  max,
  step,
  id,
  compact = false,
  roughness = 1.5,
  strokeColor,
  fillColor = 'transparent',
  textColor,
  className = '',
  ...rest
}) => {
  const theme = useContext(SettingsThemeContext);
  const palette = getControlPalette(
    theme.surfaceColor || theme.backgroundColor,
    theme.accentColor,
    textColor ?? theme.textColor,
    strokeColor ?? theme.strokeColor,
  );
  const effectiveStroke = palette.outline;
  const effectiveText = palette.text;
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);

  useEffect(() => {
    if (!containerRef.current) return;
    
    let animationFrameId: number;
    
    const updateSize = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        if (!svgRef.current || !containerRef.current) return;
        const svg = svgRef.current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;
        
        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);
        
        // Draw main border
        const rect = rc.rectangle(2, 2, width - 4, height - 4, {
          roughness: focused ? roughness * 1.3 : roughness,
          stroke: effectiveStroke,
          strokeWidth: focused ? 2.5 : 2,
          fill: fillColor,
          fillStyle: 'hachure',
          seed
        });
        svg.appendChild(rect);
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(animationFrameId);
    };
  }, [focused, roughness, effectiveStroke, fillColor, seed]);

  return (
    <div 
      ref={containerRef}
      className={`relative ${className}`}
      style={{ minHeight: compact ? '30px' : '36px' }}
    >
      <svg 
        ref={svgRef} 
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <input
        type={type}
        value={value}
        onChange={(e) => { onChange(e.target.value); }}
        aria-label={hint || undefined}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        id={id}
        onFocus={() => { setFocused(true); }}
        onBlur={() => { setFocused(false); }}
        className={`relative w-full h-full bg-transparent font-bold ${compact ? 'px-2 py-1 text-sm' : 'px-3 py-2 text-xl'}`}
        style={{ 
          zIndex: 1,
          opacity: disabled ? 0.5 : 1,
          color: effectiveText
        }}
        {...rest}
      />
    </div>
  );
};

// === SKETCHY SLIDER ===
interface SketchySliderProps extends SketchyBaseProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  /** Accessible name when no visible label is rendered. */
  ariaLabel?: string;
  showValue?: boolean;
  compact?: boolean;
  [dataAttribute: `data-${string}`]: string | number | undefined;
}

export const SketchySlider: React.FC<SketchySliderProps> = ({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  ariaLabel,
  showValue = true,
  compact = false,
  roughness = 1.5,
  strokeColor,
  fillColor,
  textColor,
  className = '',
  ...rest
}) => {
  const { effectiveText } = useResolvedColors(strokeColor, textColor);
  const theme = useContext(SettingsThemeContext);
  // Use different, contrasting colors for the track, progress and solid knob.
  // A single inherited Rough.js stroke makes all three invisible on dark UIs.
  const palette = getSliderPalette(theme.surfaceColor || theme.backgroundColor, theme.accentColor);
  const progressColor = fillColor || palette.progress;
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);

  const percentage = ((value - min) / (max - min)) * 100;

  // Store interactive params in refs so the ResizeObserver effect doesn't
  // reconnect on every mouse-move.  A separate trigger effect redraws.
  const drawParamsRef = useRef({ value, percentage, dragging });
  useEffect(() => {
    drawParamsRef.current = { value, percentage, dragging };
  });
  const updateSizeRef = useRef<() => void>(() => {});

  const updateValue = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const newPercentage = x / rect.width;
    const newValue = Math.round((min + newPercentage * (max - min)) / step) * step;
    onChange(Number(Math.max(min, Math.min(max, newValue)).toFixed(6)));
  }, [min, max, step, onChange]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setDragging(true);
    updateValue(e);
  }, [updateValue]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (dragging) updateValue(e);
    };
    const handleMouseUp = () => { setDragging(false); };

    if (dragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, updateValue]);

  useEffect(() => {
    if (!containerRef.current) return;

    let animationFrameId: number;

    const updateSize = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        if (!svgRef.current || !containerRef.current) return;
        const svg = svgRef.current;
        const { width } = containerRef.current.getBoundingClientRect();
        const height = 28;
        if (width === 0) return;

        const { percentage: p, dragging: d } = drawParamsRef.current;

        svg.setAttribute('viewBox', `0 0 ${String(width)} ${height}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);
        const generator = rc.generator;

        // Two imperfect pencil strokes, not a manufactured straight bar.
        // Keep both on the same path so the accent follows the hand-inked rail.
        const trackY = height / 2;
        const fillWidth = 10 + (p / 100) * (width - 20);
        const pencilStroke = (end: number) =>
          `M 10 ${String(trackY + 0.4)} Q ${String(10 + (end - 10) * 0.28)} ${String(trackY - 1.5)}
             ${String(10 + (end - 10) * 0.52)} ${String(trackY + 0.8)}
             T ${String(end)} ${String(trackY - 0.3)}`;
        const track = rc.draw(generator.path(pencilStroke(width - 10), {
          roughness: roughness * 1.1,
          stroke: palette.track,
          strokeWidth: 5,
          seed,
        }));
        track.setAttribute('data-slider-part','track');
        svg.appendChild(track);

        const progress = rc.draw(generator.path(pencilStroke(fillWidth), {
          roughness: roughness * 1.25,
          stroke: progressColor,
          strokeWidth: 5,
          seed: seed + 1,
        }));
        progress.setAttribute('data-slider-part','progress');
        svg.appendChild(progress);

        // Ragged paper-cut thumb, offset and asymmetrical on every side.
        const knobX = fillWidth;
        const knobSize = d ? 23 : 20;
        const knobPoints = [
          [knobX - knobSize * 0.42, trackY - knobSize * 0.23],
          [knobX - knobSize * 0.3, trackY - knobSize * 0.5],
          [knobX + knobSize * 0.12, trackY - knobSize * 0.44],
          [knobX + knobSize * 0.38, trackY - knobSize * 0.32],
          [knobX + knobSize * 0.48, trackY + knobSize * 0.16],
          [knobX + knobSize * 0.3, trackY + knobSize * 0.43],
          [knobX - knobSize * 0.06, trackY + knobSize * 0.48],
          [knobX - knobSize * 0.45, trackY + knobSize * 0.26],
        ];
        const thumb=document.createElementNS('http://www.w3.org/2000/svg','g');
        thumb.setAttribute('data-slider-part','thumb');
        // Opaque paper backing is separate from Rough.js strokes so the thumb
        // remains visible on dark themes without losing its hand-inked outline.
        const backing=document.createElementNS('http://www.w3.org/2000/svg','polygon');
        backing.setAttribute('points',knobPoints.map(([x,y])=>x+','+y).join(' '));
        backing.setAttribute('fill',palette.thumb);
        backing.setAttribute('stroke',palette.thumbBorder);
        backing.setAttribute('stroke-width','1.5');
        thumb.appendChild(backing);
        thumb.appendChild(rc.draw(generator.polygon(knobPoints as [number, number][], {
          roughness: d ? roughness * 2.2 : roughness * 1.7,
          stroke: palette.thumbBorder,
          strokeWidth: 2,
          fill: 'none',
          seed: seed + 2,
        })));
        const scribble = rc.draw(generator.path(
          `M ${String(knobX - knobSize * 0.17)} ${String(trackY + knobSize * 0.2)}
           Q ${String(knobX - 1)} ${String(trackY - knobSize * 0.13)}
             ${String(knobX + knobSize * 0.18)} ${String(trackY - knobSize * 0.19)}`, {
          roughness: roughness * 1.2,
          stroke: palette.thumbBorder,
          strokeWidth: 0.9,
          seed: seed + 3,
        }));
        scribble.setAttribute('opacity','0.45');
        thumb.appendChild(scribble);
        svg.appendChild(thumb);
      });
    };

    updateSizeRef.current = updateSize;
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(animationFrameId);
    };
  }, [roughness, palette.track, palette.thumb, palette.thumbBorder, progressColor, seed]);

  // Redraw when interactive params change (value/dragging) without
  // reconnecting the ResizeObserver.
  useEffect(() => {
    updateSizeRef.current();
  }, [value, percentage, dragging]);

  const track = (
    <div
      ref={containerRef}
      role="slider"
      aria-label={ariaLabel ?? label}
      tabIndex={0}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="relative min-w-0 cursor-pointer select-none rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      style={{ height: '32px' }}
      onMouseDown={handleMouseDown}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          onChange(Number(Math.max(min, value - step).toFixed(6)));
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          onChange(Number(Math.min(max, value + step).toFixed(6)));
        }
      }}
      {...rest}
    >
      <svg ref={svgRef} className="absolute inset-0 w-full h-full" />
    </div>
  );

  if (compact) {
    return (
      <div className={`sketch-ink-slider min-w-0 ${className}`}>
        <span className="text-sm font-semibold min-w-0 break-words leading-snug" style={{ color: effectiveText }} title={label}>{label}</span>
        {track}
        <output className="text-sm font-bold text-right tabular-nums" style={{ color: effectiveText }}>{value}</output>
      </div>
    );
  }

  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="flex justify-between items-baseline gap-2 mb-0.5">
           {label && <span className="text-xl font-bold" style={{ color: effectiveText }}>{label}</span>}
           {showValue && <span className="text-xl font-bold" style={{ color: effectiveText }}>{value}</span>}
        </div>
      )}
      {track}
    </div>
  );
};

// === SKETCHY CHECKBOX ===
interface SketchyCheckboxProps extends SketchyBaseProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export const SketchyCheckbox: React.FC<SketchyCheckboxProps> = ({
  checked,
  onChange,
  label,
  disabled = false,
  roughness = 2,
  strokeColor,
  fillColor,
  textColor,
  className = ''
}) => {
  const theme = useContext(SettingsThemeContext);
  const palette = useMemo(() => getControlPalette(
    theme.surfaceColor || theme.backgroundColor,
    fillColor ?? theme.accentColor,
    textColor ?? theme.textColor,
    strokeColor ?? theme.strokeColor,
  ), [theme.surfaceColor, theme.backgroundColor, theme.accentColor, theme.textColor,
      theme.strokeColor, fillColor, textColor]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hovered, setHovered] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);
  const size = 24;

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = svgRef.current;
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.innerHTML = '';
    const rc = rough.svg(svg);

    const box = rc.rectangle(1, 1, size - 2, size - 2, {
      roughness: hovered ? roughness * 1.15 : roughness,
      stroke: palette.outline,
      strokeWidth: 2,
      fill: 'transparent',
      seed,
    });
    svg.appendChild(box);

    if (checked) {
      const check = rc.path('M 5.5 12 L 10 17 L 19 6.5', {
        roughness: roughness * 0.5,
        stroke: palette.checkInk,
        strokeWidth: 3.5,
        seed: seed + 1,
      });
      svg.appendChild(check);
    }
  }, [checked, hovered, roughness, palette, seed]);

  return (
    <label
      data-sketchy-checkbox
      data-state={checked ? 'checked' : 'unchecked'}
      className={'inline-flex min-h-10 items-center gap-2 cursor-pointer text-base font-bold group ' + className}
      style={{ opacity: disabled ? 0.5 : 1, color: palette.text }}
      onMouseEnter={() => { setHovered(true); }}
      onMouseLeave={() => { setHovered(false); }}
    >
      <span
        data-checkbox-icon
        className="relative shrink-0 rounded-[4px] transition-transform duration-150 group-hover:scale-105 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2"
        style={{
          width: size,
          height: size,
          backgroundColor: checked ? palette.checkedFill : 'transparent',
          outlineColor: palette.outline,
        }}
      >
        <svg ref={svgRef} className="absolute inset-0 w-full h-full pointer-events-none" />
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => !disabled && onChange(event.target.checked)}
          disabled={disabled}
          className="absolute inset-0 h-full w-full opacity-0 cursor-pointer focus-visible:outline-none"
        />
      </span>
      <span>{label}</span>
    </label>
  );
};

// === SKETCHY SELECT ===
interface SketchySelectOption {
  value: string;
  label: string;
  emoji?: string;
}

interface SketchySelectProps extends SketchyBaseProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly SketchySelectOption[];
  hint?: string;
  disabled?: boolean;
  ariaLabel?: string;
  compact?: boolean;
  themeColors?: {
    backgroundColor: string;
    strokeColor: string;
    textColor: string;
  };
  id?: string;
  [dataAttribute: `data-${string}`]: string | number | undefined;
}

export const SketchySelect: React.FC<SketchySelectProps> = ({
  value,
  onChange,
  options,
  hint = 'Select…',
  disabled = false,
  id,
  ariaLabel,
  compact = false,
  roughness = 1.5,
  strokeColor,
  fillColor = 'transparent',
  textColor,
  themeColors,
  className = '',
  ...rest
}) => {
  const theme = useContext(SettingsThemeContext);
  const palette = getControlPalette(
    theme.surfaceColor || theme.backgroundColor,
    theme.accentColor,
    textColor ?? theme.textColor,
    strokeColor ?? theme.strokeColor,
  );
  const effectiveStroke = palette.outline;
  const effectiveText = palette.text;
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownSvgRef = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(-1);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);
  const selectId = useId();
  const baseId = id ?? selectId;
  const dropdownColors = themeColors ?? {
    backgroundColor: theme.surfaceColor || theme.backgroundColor,
    strokeColor: palette.outline,
    textColor: palette.text,
  };
  const dropdownPalette = getControlPalette(
    dropdownColors.backgroundColor,
    theme.accentColor,
    dropdownColors.textColor,
    dropdownColors.strokeColor,
  );

  const selectedOption = options.find(o => o.value === value);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (disabled) return;
    
    switch (e.key) {
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open && hoverIndex >= 0) {
          onChange(options[hoverIndex].value);
          setOpen(false);
          setHoverIndex(-1);
        } else {
          setOpen(!open);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        setHoverIndex(-1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          setHoverIndex(prev => (prev + 1) % options.length);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) {
          setOpen(true);
          setHoverIndex(options.length - 1);
        } else {
          setHoverIndex(prev => (prev - 1 + options.length) % options.length);
        }
        break;
      case 'Home':
        e.preventDefault();
        if (open) setHoverIndex(0);
        break;
      case 'End':
        e.preventDefault();
        if (open) setHoverIndex(options.length - 1);
        break;
    }
  }, [disabled, open, hoverIndex, options, onChange]);

  useEffect(() => {
    if (!containerRef.current) return;

    let animationFrameId: number;

    const updateSize = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        if (!svgRef.current || !containerRef.current) return;
        const svg = svgRef.current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;
        
        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);

        // Main box - use effectiveStroke for focus state
        const rect = rc.rectangle(2, 2, width - 4, height - 4, {
          roughness: open ? roughness * 1.3 : roughness,
          stroke: effectiveStroke,
          strokeWidth: 2,
          fill: fillColor,
          fillStyle: 'hachure',
          seed
        });
        svg.appendChild(rect);

        // Arrow
        const arrowX = width - 20;
        const arrowY = height / 2;
        const arrow = rc.path(
          open 
            ? `M ${String(arrowX - 6)} ${String(arrowY + 3)} L ${String(arrowX)} ${String(arrowY - 4)} L ${String(arrowX + 6)} ${String(arrowY + 3)}`
            : `M ${String(arrowX - 6)} ${String(arrowY - 3)} L ${String(arrowX)} ${String(arrowY + 4)} L ${String(arrowX + 6)} ${String(arrowY - 3)}`,
          {
            roughness: roughness * 1.5,
            stroke: effectiveText,
            strokeWidth: 2.1,
            seed: seed + 1
          }
        );
        svg.appendChild(arrow);
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(animationFrameId);
    };
  }, [open, roughness, effectiveStroke, fillColor, seed]);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => { document.removeEventListener('mousedown', handleClick); };
  }, []);

  // The list uses the same imperfect ink frame as the closed control.
  useEffect(() => {
    const panel = dropdownRef.current;
    if (!open || !panel) return;

    let frame = 0;
    const draw = () => {
      if (!dropdownSvgRef.current || !dropdownRef.current) return;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!dropdownSvgRef.current || !dropdownRef.current) return;
        const svg = dropdownSvgRef.current;
        const { width, height } = dropdownRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;
        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);
        svg.appendChild(rc.rectangle(1, 1, width - 2, height - 2, {
          roughness: roughness * 1.2,
          stroke: dropdownPalette.outline,
          strokeWidth: 2,
          fill: 'transparent',
          seed: seed + 5,
        }));
      });
    };

    draw();
    if (typeof ResizeObserver === 'undefined') {
      return () => { cancelAnimationFrame(frame); };
    }
    const observer = new ResizeObserver(draw);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [open, roughness, dropdownPalette.outline, seed]);

  return (
    <div ref={containerRef} className={`relative ${className}`} style={{ minHeight: compact ? '30px' : '32px' }}>
      <svg 
        ref={svgRef} 
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <button
        type="button"
        role="combobox"
        id={id}
        onClick={() => !disabled && setOpen(!open)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${baseId}-dropdown`}
        aria-activedescendant={open && hoverIndex >= 0 ? `${baseId}-option-${String(hoverIndex)}` : undefined}
        aria-label={ariaLabel}
        className={`relative w-full h-full px-3 text-left font-bold bg-transparent ${compact ? 'py-1 text-sm' : 'py-1.5 text-xl'}`}
        style={{ 
          zIndex: 1,
          opacity: disabled ? 0.5 : 1,
          color: effectiveText
        }}
        {...rest}
      >
        {selectedOption ? (
          <span>{selectedOption.emoji && `${selectedOption.emoji} `}{selectedOption.label}</span>
        ) : (
          <span>{hint}</span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div 
          id={`${baseId}-dropdown`}
          ref={dropdownRef}
          role="listbox"
          aria-label="Select an option"
          tabIndex={-1}
          className="absolute top-full left-0 right-0 z-50 mt-0.5 py-0.5 max-h-40 overflow-auto rounded border-2 @container"
          style={{ 
            backgroundColor: dropdownColors.backgroundColor,
            borderColor: dropdownPalette.outline,
            borderRadius: '7px 9px 6px 8px',
          }}
        >
          <svg ref={dropdownSvgRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
          {options.map((option, i) => (
            <button
              id={`${baseId}-option-${String(i)}`}
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
                setHoverIndex(-1);
              }}
              onMouseEnter={() => { setHoverIndex(i); }}
              onMouseLeave={() => { setHoverIndex(-1); }}
               className="relative z-10 w-full px-3 py-1.5 text-left font-bold text-xl transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1"
              style={{ 
                color: dropdownPalette.text,
                backgroundColor: hoverIndex === i ? dropdownPalette.outline :
                               option.value === value ? `${dropdownPalette.outline}33` : 'transparent',
                '--tw-ring-color': dropdownPalette.outline
              } as React.CSSProperties}
            >
              {option.emoji && `${option.emoji} `}{option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// === SKETCHY COLOR ===
interface SketchyColorInputProps extends SketchyBaseProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  showHex?: boolean;
  disabled?: boolean;
  id?: string;
  [dataAttribute: `data-${string}`]: string | number | undefined;
}

export const SketchyColorInput: React.FC<SketchyColorInputProps> = ({
  value,
  onChange,
  label,
  showHex = false,
  disabled = false,
  id,
  roughness = 1.5,
  strokeColor,
  textColor,
  className = '',
  ...rest
}) => {
  const theme = useContext(SettingsThemeContext);
  const palette = getControlPalette(
    theme.surfaceColor || theme.backgroundColor,
    theme.accentColor,
    textColor ?? theme.textColor,
    strokeColor ?? theme.strokeColor,
  );
  const effectiveStroke = palette.outline;
  const effectiveText = palette.text;
  const svgRef = useRef<SVGSVGElement>(null);
  const swatchRef = useRef<HTMLSpanElement>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const swatch = swatchRef.current;
    if (!swatch) return;

    let frame = 0;
    const draw = () => {
      if (!svgRef.current || !swatchRef.current) return;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!svgRef.current || !swatchRef.current) return;
        const svg = svgRef.current;
        const { width, height } = swatchRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;
        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);
        svg.appendChild(rc.rectangle(1, 1, width - 2, height - 2, {
          roughness: focused ? roughness * 1.3 : roughness,
          stroke: effectiveStroke,
          strokeWidth: focused ? 2.5 : 2,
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
    observer.observe(swatch);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [focused, roughness, effectiveStroke, seed]);

  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`.trim()}>
      <span
        ref={swatchRef}
        className="relative inline-block shrink-0"
        style={{ width: 34, height: 30, opacity: disabled ? 0.5 : 1 }}
      >
        <svg ref={svgRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-10"
          style={{ inset: 4, backgroundColor: value, borderRadius: '3px 4px 2px 3px' }}
        />
        <input
          id={id}
          type="color"
          value={value}
          onChange={(event) => { onChange(event.target.value); }}
          aria-label={label}
          disabled={disabled}
          onFocus={() => { setFocused(true); }}
          onBlur={() => { setFocused(false); }}
          className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          {...rest}
        />
      </span>
      {showHex && (
        <span className="text-sm font-bold tabular-nums" style={{ color: effectiveText }}>{value}</span>
      )}
    </span>
  );
};

// === SKETCHY BUTTON ===
interface SketchyButtonProps extends SketchyBaseProps {
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'default';
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
  ariaControls?: string;
  ariaExpanded?: boolean;
  ariaPressed?: boolean;
}

const SIZE_CLASSES: Record<string, string> = {
  sm: 'px-2 py-1 text-xl',
  md: 'px-3 py-1.5 text-base',
  lg: 'px-4 py-2 text-xl',
};

export const SketchyButton: React.FC<SketchyButtonProps> = ({
  onClick,
  children,
  disabled = false,
  variant = 'primary',
  size = 'md',
  ariaLabel,
  ariaControls,
  ariaExpanded,
  ariaPressed,
  roughness = 1.8,
  strokeColor,
  fillColor,
  textColor,
  className = ''
}) => {
  const { effectiveStroke, effectiveText } = useResolvedColors(strokeColor, textColor);
  const theme = useContext(SettingsThemeContext);
  const editorSurface = theme.surfaceColor || theme.backgroundColor;
  const palette = useMemo(() => getControlPalette(
    editorSurface, theme.accentColor, textColor ?? effectiveText, strokeColor ?? effectiveStroke,
  ), [editorSurface, theme.accentColor, textColor, effectiveText, strokeColor, effectiveStroke]);
  const selected = ariaPressed === true;
  const solidFill = selected ? palette.checkedFill
    : (fillColor && /^#[a-f0-9]{6}$/i.test(fillColor) ? fillColor : 'transparent');
  const textSurface = solidFill !== 'transparent' ? solidFill : editorSurface;
  const readableText = getControlPalette(textSurface, theme.accentColor, textColor ?? effectiveText).text;
  const borderInk = selected ? palette.checkInk : palette.outline;
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);
  const hoverAnnotationRef = useRef<ReturnType<typeof annotate> | null>(null);
  const clickAnnotationRef = useRef<ReturnType<typeof annotate> | null>(null);
  const clickHideTimeoutRef = useRef<number | null>(null);

  // Use a subdued fill so the outline and annotation remain the focus.
  const effectiveFill = selected ? 'transparent' : (fillColor ?? 'transparent');

  // Text color: explicit textColor > compute contrast from fill
  const resolvedTextColor = selected ? palette.checkInk : (fillColor ? readableText : palette.text);

  useEffect(() => {
    if (!containerRef.current) return;

    hoverAnnotationRef.current = annotate(containerRef.current, {
      type: 'box',
      color: borderInk,
      strokeWidth: 2,
      padding: 4,
      iterations: 1,
      animationDuration: 140,
    });

    clickAnnotationRef.current = annotate(containerRef.current, {
      type: 'box',
      color: borderInk,
      strokeWidth: 2,
      padding: 6,
      iterations: 2,
      animationDuration: 220,
    });

    hoverAnnotationRef.current?.hide();
    clickAnnotationRef.current?.hide();

    return () => {
      if (clickHideTimeoutRef.current) {
        window.clearTimeout(clickHideTimeoutRef.current);
        clickHideTimeoutRef.current = null;
      }

      hoverAnnotationRef.current?.remove();
      clickAnnotationRef.current?.remove();
      hoverAnnotationRef.current = null;
      clickAnnotationRef.current = null;
    };
  }, [borderInk]);

  useEffect(() => {
    if (disabled || !hovered) {
      hoverAnnotationRef.current?.hide();
      return;
    }

    hoverAnnotationRef.current?.show();
  }, [disabled, hovered]);

  useEffect(() => {
    if (disabled) return;

    if (pressed) {
      if (clickHideTimeoutRef.current) {
        window.clearTimeout(clickHideTimeoutRef.current);
      }
      clickAnnotationRef.current?.show();
      return;
    }

    clickHideTimeoutRef.current = window.setTimeout(() => {
      clickAnnotationRef.current?.hide();
    }, 120);
  }, [disabled, pressed]);

  // Store interactive params in refs so the ResizeObserver effect doesn't
  // reconnect on every hover/press change.
  const drawParamsRef = useRef({ hovered, pressed, disabled });
  useEffect(() => {
    drawParamsRef.current = { hovered, pressed, disabled };
  });
  const updateSizeRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!containerRef.current) return;

    let animationFrameId: number;

    const updateSize = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        if (!svgRef.current || !containerRef.current) return;
        const svg = svgRef.current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        if (width === 0 || height === 0) return;

        const { hovered: h, pressed: p, disabled: d } = drawParamsRef.current;

        svg.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
        svg.innerHTML = '';
        const rc = rough.svg(svg);

        // Main button - squish effect increases roughness on press
        const rect = rc.rectangle(2, 2, width - 4, height - 4, {
          roughness: p ? roughness * 1.6 : (h ? roughness * 1.3 : roughness),
          stroke: borderInk,
          strokeWidth: p ? 2.5 : 2,
          fill: d ? '#666' : effectiveFill,
          fillStyle: 'hachure',
          seed: seed + 1
        });
        svg.appendChild(rect);
      });
    };

    updateSizeRef.current = updateSize;
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(animationFrameId);
    };
  }, [roughness, effectiveFill, borderInk, seed]);

  // Redraw when hover/press state changes without reconnecting the observer.
  useEffect(() => {
    updateSizeRef.current();
  }, [hovered, pressed, disabled]);

  return (
    <div 
      ref={containerRef}
      className={`relative inline-block group ${className}`}
      style={{
        backgroundColor: solidFill,
        borderRadius: 5,
        transform: pressed && !disabled ? 'translate(2px, 2px)' : 'translate(0, 0)',
        transition: 'transform 0.1s ease'
      }}
    >
      <svg 
        ref={svgRef} 
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />
      <button
        type="button"
        onClick={() => !disabled && onClick()}
        disabled={disabled}
        onMouseEnter={() => { setHovered(true); }}
        onMouseLeave={() => { setHovered(false); setPressed(false); }}
        onMouseDown={() => { setPressed(true); }}
        onMouseUp={() => { setPressed(false); }}
        aria-label={ariaLabel}
        aria-controls={ariaControls}
        aria-expanded={ariaExpanded}
        aria-pressed={ariaPressed}
        data-active={ariaPressed === undefined ? undefined : String(ariaPressed)}
          className={`relative flex w-full h-full items-center justify-center font-black italic bg-transparent min-h-[34px] ${SIZE_CLASSES[size]} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:ring-2 focus-visible:ring-offset-2`}
        style={{
          zIndex: 1,
          minHeight: ariaPressed === undefined ? undefined : 36,
          minWidth: ariaPressed === undefined ? undefined : 44,
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: resolvedTextColor,
          '--tw-ring-color': borderInk
        } as React.CSSProperties}
      >
        {children}
      </button>
    </div>
  );
};

// === SKETCHY DIVIDER ===
interface SketchyDividerProps extends SketchyBaseProps {
  style?: 'single' | 'double' | 'zigzag';
}

export const SketchyDivider: React.FC<SketchyDividerProps> = ({
  roughness = 1.5,
  strokeColor,
  className = '',
  style: dividerStyle = 'single'
}) => {
  const { effectiveStroke } = useResolvedColors(strokeColor);
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 0x7FFFFFFF) + 1);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) setWidth(w);
      }
    });
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); };
  }, []);

  useEffect(() => {
    if (!svgRef.current || width === 0) return;
    const svg = svgRef.current;
    
    svg.innerHTML = '';
    const rc = rough.svg(svg);

    if (dividerStyle === 'double') {
      const line1 = rc.line(0, 6, width, 6, { roughness, stroke: effectiveStroke, strokeWidth: 2, seed });
      const line2 = rc.line(0, 14, width, 14, { roughness, stroke: effectiveStroke, strokeWidth: 2, seed: seed + 1 });
      svg.appendChild(line1);
      svg.appendChild(line2);
    } else if (dividerStyle === 'zigzag') {
      let path = `M 0 10`;
      for (let x = 0; x < width; x += 20) {
        path += ` L ${String(x + 10)} 4 L ${String(x + 20)} 16`;
      }
      const zigzag = rc.path(path, { roughness: roughness * 0.8, stroke: effectiveStroke, strokeWidth: 2, seed });
      svg.appendChild(zigzag);
    } else {
      const line = rc.line(0, 10, width, 10, { roughness, stroke: effectiveStroke, strokeWidth: 2, seed });
      svg.appendChild(line);
    }
  }, [width, roughness, effectiveStroke, dividerStyle, seed]);

  return (
    <div ref={containerRef} className={`w-full ${className}`} style={{ height: '20px' }}>
      <svg ref={svgRef} viewBox={`0 0 ${String(width)} 20`} className="w-full h-full" />
    </div>
  );
};


