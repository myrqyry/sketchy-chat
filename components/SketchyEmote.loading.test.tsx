import React from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

let SketchyEmote: typeof import('./SketchyEmote').default;

describe('SketchyEmote pending conversion', () => {
  beforeAll(async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {},
    }));
    ({ default: SketchyEmote } = await import('./SketchyEmote'));
  });
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  afterAll(() => vi.unstubAllGlobals());

  it('reserves the emote footprint until conversion actually completes', () => {
    const view = render(
      <SketchyEmote src="/still.png" alt="Waving" width={36} height={24}
        strokeColor="#9037ab" animated={false} loading />,
    );
    const pending = view.container.querySelector('[data-emote-conversion-scribble]');
    expect(pending).not.toBeNull();
    expect((pending as HTMLElement).style.width).toBe('36px');
    expect((pending as HTMLElement).style.height).toBe('24px');
    expect(pending?.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(view.queryByAltText('Waving')).toBeNull();

    act(() => { vi.advanceTimersByTime(2999); });
    expect(view.queryByAltText('Waving')).toBeNull();

    act(() => { vi.advanceTimersByTime(20_001); });
    expect(view.queryByAltText('Waving')).toBeNull();
    expect(view.container.querySelector('[data-emote-conversion-scribble]')).not.toBeNull();

    view.rerender(
      <SketchyEmote src="data:image/svg+xml;base64,c2tldGNo" alt="Waving" width={36}
        height={24} animated={false} />,
    );
    expect(view.getByAltText('Waving').getAttribute('src')).toContain('data:image/svg+xml');
  });

  it('fits unknown fallback dimensions on the displayed image load without a second request', () => {
    const view = render(<SketchyEmote src="/wide.gif" alt="Wide fallback" width={36} height={36}
      fitSourceDimensions animated={false} liveSketch style={{height: '36px', maxHeight: '36px'}} />);
    const image = view.getByAltText('Wide fallback') as HTMLImageElement;
    Object.defineProperties(image, { naturalWidth: {value: 120, configurable: true}, naturalHeight: {value: 40, configurable: true} });
    fireEvent.load(image);
    expect(image.getAttribute('src')).toBe('/wide.gif');
    expect([image.width, image.height]).toEqual([36, 12]);
    expect(image.closest('span[style*="overflow: hidden"]')?.getAttribute('style')).toContain('height: 12px');
    view.rerender(<SketchyEmote src="/tall.gif" alt="Wide fallback" width={36} height={36}
      fitSourceDimensions animated={false} liveSketch />);
    expect([image.width, image.height]).toEqual([36, 36]);
    Object.defineProperties(image, { naturalWidth: {value: 20, configurable: true}, naturalHeight: {value: 100, configurable: true} });
    fireEvent.load(image);
    expect([image.width, image.height]).toEqual([7, 36]);
  });

  it('height-fits a wide emote on native fallback load without distorting it', () => {
    const view=render(<SketchyEmote src="/wide.gif" alt="Height-fit emote" width={36} height={36}
      fitSourceDimensions sizeFit="height" animated={false} liveSketch />);
    const image=view.getByAltText('Height-fit emote') as HTMLImageElement;
    Object.defineProperties(image,{naturalWidth:{value:120},naturalHeight:{value:40}});
    fireEvent.load(image);
    expect([image.width,image.height]).toEqual([108,36]);
  });

  it('fits an already-loaded badge when its dimensionless fallback arrives later', () => {
    const view = render(<SketchyEmote src="/badge.png" alt="Badge" width={18} height={18} animated={false} />);
    const image = view.getByAltText('Badge') as HTMLImageElement;
    Object.defineProperties(image, {complete:{value:true}, naturalWidth:{value:90}, naturalHeight:{value:30}});
    fireEvent.load(image);
    view.rerender(<SketchyEmote src="/badge.png" alt="Badge" width={18} height={18}
      fitSourceDimensions animated={false} liveSketch />);
    expect([image.width,image.height]).toEqual([18,6]);
  });

  it('applies wide modifiers after fitting the unknown source dimensions', () => {
    const view = render(<SketchyEmote src="/wide.gif" alt="Wide modifier" width={32} height={32}
      fitSourceDimensions animated={false} liveSketch ffzEffects={8} wideScale={4}
      style={{width:128, height:'32px'}} />);
    const image = view.getByAltText('Wide modifier') as HTMLImageElement;
    Object.defineProperties(image, {naturalWidth:{value:96}, naturalHeight:{value:32}});
    fireEvent.load(image);
    expect([image.width,image.height]).toEqual([128,11]);
    expect(image.closest('span[style*="overflow: hidden"]')?.getAttribute('style')).toContain('height: 11px');
  });

  it('plays traced animation frames at their actual frame delays and cleans up on unmount', () => {
    const frames=['data:image/svg+xml;base64,YQ==','data:image/svg+xml;base64,Yg=='];
    const view=render(<SketchyEmote src={frames[0]} alt="Animated" width={32} height={20}
      animated={false} animateScribble={false} boilFrames={frames} frameDurations={[80,220]} />);
    const image=view.getByAltText('Animated') as HTMLImageElement;
    expect(image.src).toContain('YQ==');
    act(() => { vi.advanceTimersByTime(79); });
    expect(image.src).toContain('YQ==');
    act(() => { vi.advanceTimersByTime(1); });
    expect(image.src).toContain('Yg==');
    act(() => { vi.advanceTimersByTime(219); });
    expect(image.src).toContain('Yg==');
    act(() => { vi.advanceTimersByTime(1); });
    expect(image.src).toContain('YQ==');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps genuinely unreadable native artwork moving without inventing a second ink style', () => {
    const view=render(<SketchyEmote src="/long.gif" alt="Native motion" width={36} height={36} animated={false} liveSketch roughness={2.5} />);
    expect(view.getByAltText('Native motion').getAttribute('src')).toBe('/long.gif');
    expect(view.getByAltText('Native motion').hasAttribute('data-unconverted-artwork')).toBe(true);
    expect(view.container.querySelector('feDisplacementMap')).toBeNull();
  });

  it('does not slow down fast native source frames', () => {
    const frames=['data:image/svg+xml,first','data:image/svg+xml,second'];
    const view=render(<SketchyEmote src={frames[0]} alt="Fast" width={32} height={32}
      animated={false} boilFrames={frames} frameDurations={[20,30]} />);
    const image=view.getByAltText('Fast');
    act(() => { vi.advanceTimersByTime(20); });
    expect(image.getAttribute('src')).toBe(frames[1]);
    act(() => { vi.advanceTimersByTime(30); });
    expect(image.getAttribute('src')).toBe(frames[0]);
    view.unmount();
  });

  it('plays pre-rendered ink variants without moving the next source frame early', () => {
    const frames=['data:image/svg+xml,first-source', 'data:image/svg+xml,second-source-ink-a',
      'data:image/svg+xml,second-source-ink-b'];
    const view=render(<SketchyEmote src={frames[0]} alt="Animated boil" width={32} height={32}
      animated={false} boilFrames={frames} frameDurations={[100,120,120]} />);
    const image=view.getByAltText('Animated boil') as HTMLImageElement;
    act(() => { vi.advanceTimersByTime(100); });
    expect(image.getAttribute('src')).toBe(frames[1]);
    act(() => { vi.advanceTimersByTime(120); });
    expect(image.getAttribute('src')).toBe(frames[2]);
    act(() => { vi.advanceTimersByTime(120); });
    expect(image.getAttribute('src')).toBe(frames[0]);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the replacement source pending without retaining any fallback timer', () => {
    const view = render(<SketchyEmote src="/first.png" alt="First" width={32} height={32} loading animated={false} />);
    act(() => { vi.advanceTimersByTime(2000); });
    view.rerender(<SketchyEmote src="/second.png" alt="Second" width={32} height={32} loading animated={false} />);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(view.queryByAltText('Second')).toBeNull();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(view.queryByAltText('Second')).toBeNull();
    expect(view.getByRole('img',{name:'Second'}).hasAttribute('data-emote-conversion-scribble')).toBe(true);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
