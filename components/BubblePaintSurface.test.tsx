import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MessageShape, SevenTVPaint } from '../types';
import { BubblePaintSurface } from './BubblePaintSurface';

const paint: SevenTVPaint = {
  layers: [
    {color: 'rgba(50, 100, 120, 1)', opacity: 1},
    {backgroundImage:'linear-gradient(35deg, red, blue)', opacity: 0.4},
    {backgroundImage:'url("https://cdn.7tv.app/paint/sample.webp")', opacity: 0.7},
  ],
  filter:'drop-shadow(1px 2px 3px rgba(0,0,0,.5))',
};
const shapes: MessageShape[] = ['rectangle','rounded','ellipse','diamond','cloud','arc'];

describe('whole-message 7TV paint surface', () => {
  it.each(shapes)('%s uses one shape-sized clip, preserving every paint layer', shape => {
    const {container} = render(<BubblePaintSurface
      paint={paint} width={320} height={180} shape={shape}
      padding={8} seed={42} backgroundColor="#aabbcc"
    />);
    const wrapper = container.querySelector<HTMLElement>('[data-bubble-paint]')!;
    const clipped = container.querySelector<HTMLElement>('[data-bubble-paint-clip]')!;
    const layers = container.querySelectorAll<HTMLElement>('[data-bubble-paint-layer]');
    expect(wrapper).not.toBeNull();
    expect(wrapper.style.filter).toContain('drop-shadow(');
    expect(clipped.style.clipPath).toContain('path(');
    expect(layers).toHaveLength(3);
    expect(layers[0].style.backgroundColor).toBe('rgb(50, 100, 120)');
    expect(layers[1].style.backgroundImage).toContain('linear-gradient(');
    expect(layers[1].style.opacity).toBe('0.4');
    expect(layers[2].style.opacity).toBe('0.7');
    expect(layers[2].style.backgroundImage).toContain('https://cdn.7tv.app');
    expect(clipped.style.backgroundColor).toBe('rgb(170, 187, 204)');
    expect(clipped.style.pointerEvents).toBe('none');
    const wash=clipped.querySelector<HTMLElement>('[data-bubble-paint-wash]');
    expect(wash?.style.filter).toContain('blur(');
    expect(Number(wash?.style.opacity)).toBeLessThan(1);
  });

  it('does not render a paint plane for missing layers or zero dimensions', () => {
    const {container,rerender} = render(<BubblePaintSurface
      width={320} height={180} shape="rounded" padding={8}
      seed={42} backgroundColor="#123456"
    />);
    expect(container.querySelector('[data-bubble-paint]')).toBeNull();
    rerender(<BubblePaintSurface paint={paint} width={0} height={180} shape="rounded"
      padding={8} seed={42} backgroundColor="#123456" />);
    expect(container.querySelector('[data-bubble-paint]')).toBeNull();
  });
});
