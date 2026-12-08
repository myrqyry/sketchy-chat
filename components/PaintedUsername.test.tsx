import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PaintedUsername } from './PaintedUsername';

describe('Sketchy Chat v4 username layers', () => {
  const paint = {
    layers: [
      { color: 'rgba(20, 40, 60, 1)', opacity: 1 },
      { backgroundImage: 'linear-gradient(45deg, red, blue)', opacity: .4 },
      { backgroundImage: 'url("https://cdn.7tv.app/paint/valid.webp")', opacity: .7 },
    ],
    filter: 'drop-shadow(1px 2px 3px rgba(0,0,0,.5))',
  };

  it('renders 7TV overlays individually, with the original name accessible', () => {
    const { container } = render(<PaintedUsername text="Sketched" color="#55aaee" paint={paint} fontSize={18} />);
    const name = container.querySelector<HTMLElement>('[data-name-base]')!;
    expect(name.style.color || name.parentElement?.style.color).toBe('rgb(85, 170, 238)');
    const layers = container.querySelectorAll<HTMLElement>('[data-name-paint-layer]');
    expect(layers).toHaveLength(3);
    expect(layers[0].style.opacity).toBe('1');
    expect(layers[1].style.opacity).toBe('0.4');
    expect(layers[2].style.opacity).toBe('0.7');
    expect(layers[1].style.backgroundImage).toContain('linear-gradient');
    expect(layers[2].style.backgroundImage).toContain('https://cdn.7tv.app');
    expect(container.querySelector<HTMLElement>('[data-name-paint]')?.style.filter).toBe(paint.filter);
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
  });

  it('preserves visible native color for empty paints and after disabling paints', () => {
    const { container, rerender } = render(<PaintedUsername text="Readable" color="#334455"
      paint={{ layers: [], filter: 'drop-shadow(0 1px 1px black)' }} fontSize={17} />);
    expect(container.querySelector<HTMLElement>('[data-name-base]')?.parentElement?.style.color).toBe('rgb(51, 68, 85)');
    rerender(<PaintedUsername text="Readable" color="#334455" fontSize={17} />);
    expect(container.querySelector('[data-name-paint]')).toBeNull();
    expect(container.querySelectorAll('[data-name-paint-layer]')).toHaveLength(0);
    expect(container.querySelector<HTMLElement>('[data-name-base]')?.parentElement?.style.color).toBe('rgb(51, 68, 85)');
  });
});