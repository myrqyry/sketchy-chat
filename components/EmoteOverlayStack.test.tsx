import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmoteOverlayStack } from './EmoteOverlayStack';
import type { InkAtlas } from '../types';

describe('EmoteOverlayStack', () => {
  afterEach(() => vi.useRealTimers());
  const layers = [
    { src: 'https://example.com/hat.webp', alt: 'Hat' },
    { src: 'https://example.com/eyes.webp', alt: 'Eyes' },
  ];

  it('cycles every converted animated overlay frame without freezing on its first traced SVG', () => {
    vi.useFakeTimers();
    const frames = ['data:image/svg+xml,sketch-frame-0', 'data:image/svg+xml,sketch-frame-1'];
    const view = render(<EmoteOverlayStack
      layers={[{src:'/moving.gif',alt:'Moving Layer'}]}
      sources={{'/moving.gif':{dataUrl:frames[0],frames,frameDurations:[20,30],width:32,height:32,liveSketch:false}}}
      loading={new Set()}><img src="/static.png" alt="Static Base" /></EmoteOverlayStack>);
    const image=view.container.querySelector<HTMLImageElement>('[data-emote-overlay] img')!;
    expect(image.getAttribute('src')).toBe(frames[0]);
    act(() => { vi.advanceTimersByTime(20); });
    expect(image.getAttribute('src')).toBe(frames[1]);
    act(() => { vi.advanceTimersByTime(30); });
    expect(image.getAttribute('src')).toBe(frames[0]);
    expect(view.getByAltText('Static Base').getAttribute('src')).toBe('/static.png');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('plays an atlas-backed overlay independently of its static base',()=>{
    vi.useFakeTimers();
    const atlas:InkAtlas={pages:[{dataUrl:'data:image/png;base64,shared',width:100,height:50}],
      frames:[{page:0,x:2,y:2,width:40,height:40},{page:0,x:48,y:2,width:40,height:40}]};
    const view=render(<EmoteOverlayStack layers={[{src:'/hat.gif',alt:'Hat'}]}
      sources={{'/hat.gif':{dataUrl:atlas.pages[0].dataUrl,atlas,frameDurations:[20,30]}}}
      loading={new Set()}><img src="/base.png" alt="Static Base"/></EmoteOverlayStack>);
    const overlay=view.container.querySelector('[data-emote-overlay] [data-emote-atlas]');
    expect(overlay?.getAttribute('data-atlas-frame')).toBe('0');
    act(()=>{vi.advanceTimersByTime(20);});
    expect(overlay?.getAttribute('data-atlas-frame')).toBe('1');
    expect(overlay?.querySelector('image')?.getAttribute('href')).toBe(atlas.pages[0].dataUrl);
    expect(view.getByAltText('Static Base').getAttribute('src')).toBe('/base.png');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('layers both zero-width emotes over one base rather than occupying chat layout slots', () => {
    render(
      <EmoteOverlayStack
        layers={layers}
        sources={{}}
        loading={new Set()}
      >
        <img src="https://example.com/base.webp" alt="Base" />
      </EmoteOverlayStack>,
    );
    const stack = screen.getByTestId('emote-overlay-stack');
    expect(within(stack).getByAltText('Base').getAttribute('src')).toBe('https://example.com/base.webp');
    const overlaySlots = stack.querySelectorAll('[data-emote-overlay]');
    expect(overlaySlots).toHaveLength(2);
    expect((overlaySlots[0] as HTMLElement).style.position).toBe('absolute');
    expect((overlaySlots[0] as HTMLElement).style.inset).toBe('0px');
    expect((overlaySlots[1] as HTMLElement).style.position).toBe('absolute');
    expect((overlaySlots[1] as HTMLElement).style.inset).toBe('0px');
    expect(within(stack).getAllByRole('img')).toHaveLength(1); // decorative overlays are hidden from AT
    expect(stack.querySelectorAll('img')).toHaveLength(3);
  });

  it('renders sketchified layered assets when ready while not hiding the base during conversion', () => {
    render(
      <EmoteOverlayStack
        layers={layers}
        sources={{ 'https://example.com/hat.webp': { dataUrl: 'data:image/svg+xml,converted' } }}
        loading={new Set(['https://example.com/eyes.webp'])}
      >
        <img src="https://example.com/base.webp" alt="Base" />
      </EmoteOverlayStack>,
    );
    const stack = screen.getByTestId('emote-overlay-stack');
    expect(stack.querySelectorAll('img')).toHaveLength(3);
    expect(stack.querySelectorAll('[data-emote-overlay] img')[1]?.getAttribute('src')).toBe('https://example.com/eyes.webp');
    expect(stack.querySelector('[data-emote-overlay] img')?.getAttribute('src'))
      .toBe('data:image/svg+xml,converted');
    expect(within(stack).getByAltText('Base')).not.toBeNull();
  });
});
