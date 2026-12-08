import React, { forwardRef } from 'react';
import type { SevenTVPaint } from '../types';

interface Props {
  text: string;
  color: string;
  fontSize: number;
  paint?: SevenTVPaint;
}

/** Only visual compositing happens here; Chatbus owns the provider data. */
export const PaintedUsername = forwardRef<HTMLSpanElement, Props>(function PaintedUsername(
  { text, color, fontSize, paint }, ref,
) {
  const layers = paint?.layers ?? [];
  return (
    <span
      ref={ref}
      className="font-bold inline-block handwritten-username leading-tight"
      style={{
        fontSize: fontSize + 'px',
        color,
        ...(paint ? { position: 'relative', isolation: 'isolate' as const, filter: paint.filter } : {}),
      }}
      {...(paint ? { 'data-name-paint': 'true' } : {})}
    >
      <span data-name-base="true" style={{ color }}>{text}</span>
      {layers.map((layer, index) => (
        <span
          key={index}
          aria-hidden="true"
          data-name-paint-layer={index}
          style={{
            position: 'absolute',
            inset: 0,
            whiteSpace: 'pre',
            pointerEvents: 'none',
            opacity: layer.opacity,
            ...(layer.backgroundImage
              ? {
                  backgroundImage: layer.backgroundImage,
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  color: 'transparent',
                }
              : { color: layer.color }),
          }}
        >
          {text}
        </span>
      ))}
    </span>
  );
});