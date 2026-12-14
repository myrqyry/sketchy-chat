import React from 'react';
import { render, waitFor, cleanup, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gsap from 'gsap';

const mocked = vi.hoisted(() => ({ reveal: vi.fn() }));
vi.mock('../utils/animations', () => ({ animateSketchyPath: mocked.reveal }));

import ScribbleBox from './ScribbleBox';

describe('Sketchy message bubble lifecycle', () => {
  const makeBoil = () => vi.fn<NonNullable<typeof gsap.effects.sketchyBoil>>(() => gsap.timeline({paused:true}));
  beforeEach(() => {
    mocked.reveal.mockReset();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(160);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('cycles the actual paper and ink silhouette without restarting the message reveal', async () => {
    const view = render(<ScribbleBox seed={42} animated boilIntensity={0}
      premium={{ borderMorph: { shapes: ['rectangle', 'diamond', 'ellipse'], interval: .05 } }}>
      Shape cycling
    </ScribbleBox>);
    const path = () => view.container.querySelector('[data-role="base"] > path')?.getAttribute('d');
    await waitFor(() => { expect(path()).toBeTruthy(); });
    const first = path();
    const content = view.getByText('Shape cycling');
    const originalPadding = content.style.padding;
    const reveals = mocked.reveal.mock.calls.length;
    await waitFor(() => { expect(path()).not.toBe(first); });
    const second = path();
    await waitFor(() => { expect(path()).not.toBe(second); });
    expect(content.style.padding).toBe(originalPadding);
    expect(mocked.reveal).toHaveBeenCalledTimes(reveals);
    view.unmount();
  });

  it('paints the actual canonical paper path with the selected premium gradient', () => {
    const view = render(<ScribbleBox seed={42} fillStyle="solid" backgroundColor="#decabc"
      premium={{ fill:{type:'gradient',colors:['#ff0000','#0000ff'],speed:2} }}>Gradient</ScribbleBox>);
    const gradient = view.container.querySelector('linearGradient');
    expect(gradient).not.toBeNull();
    expect(view.container.querySelector('[data-role="base"] > path')?.getAttribute('fill')).toBe('url(#'+gradient?.id+')');
    view.rerender(<ScribbleBox seed={42} fillStyle="solid" backgroundColor="#decabc">Gradient</ScribbleBox>);
    expect(view.container.querySelector('[data-role="base"] > path')?.getAttribute('fill')).toBe('#decabc');
  });
  it('stops cycling and restores the ordinary shape when morph is disabled', () => {
    vi.useFakeTimers();
    try {
      const view = render(<ScribbleBox seed={42} messageShape="rounded"
        premium={{ borderMorph: { shapes: ['rectangle', 'ellipse'], interval: 1 } }}>Shape</ScribbleBox>);
      const path = () => view.container.querySelector('[data-role="base"] > path')?.getAttribute('d');
      const first = path();
      expect(first).toBeTruthy();
      act(() => { vi.advanceTimersByTime(1000); });
      expect(path()).not.toBe(first);
      view.rerender(<ScribbleBox seed={42} messageShape="rounded">Shape</ScribbleBox>);
      const restored = path();
      expect(restored).not.toBe(first);
      act(() => { vi.advanceTimersByTime(3000); });
      expect(path()).toBe(restored);
      view.unmount();
    } finally { vi.useRealTimers(); }
  });

  it('colors the original rough outline with layered paints and updates them without replacing ink geometry',async()=>{
    const props={minWidth:320,maxWidth:320,seed:42,animated:true,boilIntensity:3,outlineColorOverride:'#ef512a'};
    const paint={layers:[{color:'#ff0044',opacity:1},{backgroundImage:'linear-gradient(90deg, red, blue)',opacity:.7}]};
    const view=render(<ScribbleBox {...props} paint={paint}>Painted outline</ScribbleBox>);
    await waitFor(()=>{expect(view.container.querySelectorAll('[data-outline-paint]')).toHaveLength(3);});
    const paths=Array.from(view.container.querySelectorAll('[data-role="outline"] mask path'));
    expect(paths.length).toBeGreaterThan(0);
    const masks=Array.from(view.container.querySelectorAll('[data-role="outline"] mask'));
    expect(new Set(masks.map(mask=>mask.id)).size).toBe(3);
    const layers=view.container.querySelectorAll<HTMLElement>('[data-outline-paint-layer]');
    expect(layers).toHaveLength(6);
    expect(layers[1].style.backgroundImage).toContain('linear-gradient');
    view.rerender(<ScribbleBox {...props} paint={{layers:[{color:'#00ccaa',opacity:1}]}}>Painted outline</ScribbleBox>);
    await waitFor(()=>{expect(view.container.querySelector<HTMLElement>('[data-outline-paint-layer]')?.style.backgroundColor).toBe('rgb(0, 204, 170)');});
    expect(Array.from(view.container.querySelectorAll('[data-role="outline"] mask path'))).toEqual(paths);
  });

  it('paints the speech-tail outline without replacing its paper fill', async()=>{
    const view=render(<ScribbleBox minWidth={320} seed={42} showTail fillStyle="solid"
      backgroundColor="#decabc" outlineColorOverride="#ef512a"
      paint={{layers:[{color:'#00ccaa',opacity:1}]}}>Tail</ScribbleBox>);
    await waitFor(()=>{expect(view.container.querySelector('[data-role="tail"] [data-outline-paint]')).not.toBeNull();});
    expect(view.container.querySelector('[data-role="tail"] > path')?.getAttribute('fill')).toBe('#decabc');
    expect(view.container.querySelector('[data-role="tail"] [data-outline-paint-layer]')).not.toBeNull();
  });

  it('uses repeatable geometry when the supplied seed is zero', async () => {
    const firstView = render(<ScribbleBox minWidth={320} maxWidth={320} seed={0}>
      <p>Stable fallback seed</p>
    </ScribbleBox>);
    await waitFor(() => { expect(firstView.container.querySelector('[data-role="outline"]')).not.toBeNull(); });
    const getOutlineGeometry = (root: HTMLElement) => Array.from(
      root.querySelectorAll('[data-role="outline"] path'),
      (path) => path.getAttribute('d')
    );
    const firstGeometry = getOutlineGeometry(firstView.container);
    firstView.unmount();

    const secondView = render(<ScribbleBox minWidth={320} maxWidth={320} seed={0}>
      <p>Stable fallback seed</p>
    </ScribbleBox>);
    await waitFor(() => { expect(secondView.container.querySelector('[data-role="outline"]')).not.toBeNull(); });

    expect(getOutlineGeometry(secondView.container)).toEqual(firstGeometry);
  });

  it('defers queued geometry reveal until lane entry',async()=>{
    const view=render(<ScribbleBox minWidth={320} seed={42} animated={false} deferReveal>Queued</ScribbleBox>);
    await waitFor(()=>expect(view.container.querySelector('[data-role="outline"]')).not.toBeNull());
    expect(mocked.reveal).not.toHaveBeenCalled();
    view.rerender(<ScribbleBox minWidth={320} seed={42} animated>Queued</ScribbleBox>);
    await waitFor(()=>expect(mocked.reveal).toHaveBeenCalled());
  });
  it('reveals a mounted message only once, not again when editor settings change', async () => {
    const original = gsap.effects.sketchyBoil;
    gsap.effects.sketchyBoil = makeBoil();
    try {
      const base = {
        minWidth: 320, maxWidth: 320, seed: 123, animated: true,
        roughness: 1, bowing: 1, animationSpeed: 1,
      };
      const view = render(<ScribbleBox {...base}><p>Example message</p></ScribbleBox>);
      await waitFor(() => { expect(mocked.reveal.mock.calls.length).toBeGreaterThan(0); });
      const first = mocked.reveal.mock.calls.length;
      view.rerender(<ScribbleBox {...base} animationSpeed={1.8} roughness={2}>
        <p>Example message</p>
      </ScribbleBox>);
      await waitFor(() => {
        const outline = view.container.querySelector('g[data-role="outline"]');
        expect(outline).not.toBeNull();
      });
      expect(mocked.reveal).toHaveBeenCalledTimes(first);
    } finally {
      gsap.effects.sketchyBoil = original;
    }
  });
  it.each([
    [0, 0],
    [1, 2],
    [2, 2],
    [3, 3],
    [4, 4],
    [10, 4],
  ])('honors ink boil intensity %i with %i alternate outline frames', async (intensity, expectedFrames) => {
    const original = gsap.effects.sketchyBoil;
    const boil = makeBoil();
    gsap.effects.sketchyBoil = boil;
    try {
      const view = render(<ScribbleBox minWidth={320} maxWidth={320} seed={789} animated
        roughness={2} bowing={1} boilIntensity={intensity} variationIntensity={5}>
        <p>Settings-controlled boil</p>
      </ScribbleBox>);
      await waitFor(() => { expect(view.container.querySelectorAll('g[data-frame]')).toHaveLength(1); });
      expect(view.container.querySelectorAll('[data-boil-ink]')).toHaveLength(expectedFrames);
      expect(view.container.querySelectorAll('[data-role="base"]')).toHaveLength(1);
      if (expectedFrames > 1) {
        expect(boil).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({ isFrames: true }));
      } else {
        expect(boil).not.toHaveBeenCalled();
      }
    } finally {
      gsap.effects.sketchyBoil = original;
    }
  });

  it('cycles distinct hand-drawn ink outlines without moving or replacing the message surface', async () => {
    const original = gsap.effects.sketchyBoil;
    const boil = makeBoil();
    gsap.effects.sketchyBoil = boil;
    try {
      const view=render(<ScribbleBox minWidth={320} maxWidth={320} seed={456} animated
        roughness={2} bowing={1} boilIntensity={3} variationIntensity={5}>
        <p>Stable bubble</p>
      </ScribbleBox>);
      await waitFor(()=>{ expect(view.container.querySelectorAll('g[data-frame]').length).toBeGreaterThan(0); });
      expect(view.container.querySelectorAll('g[data-frame]')).toHaveLength(1);
      expect(view.container.querySelectorAll('[data-role="base"]')).toHaveLength(1);
      const inkFrames = Array.from(view.container.querySelectorAll<SVGGElement>('[data-boil-ink]'));
      expect(inkFrames).toHaveLength(3);
      const strokePaths = inkFrames.map(frame =>
        Array.from(frame.querySelectorAll('path')).map(path => path.getAttribute('d')).join('|')
      );
      expect(new Set(strokePaths).size).toBeGreaterThan(1);
      expect(inkFrames.every(frame => !frame.hasAttribute('transform'))).toBe(true);
      expect(boil).toHaveBeenCalled();
      const [targets, config] = boil.mock.calls.at(-1) ?? [];
      expect(targets).toEqual(inkFrames);
      expect(config).toMatchObject({isFrames:true});
    } finally {
      gsap.effects.sketchyBoil = original;
    }
  });

  it.each(['hachure', 'dots', 'cross-hatch'] as const)(
    'boils the %s fill texture with the outline while keeping the background shape fixed',
    async (fillStyle) => {
      const original = gsap.effects.sketchyBoil;
      const boil = makeBoil();
      gsap.effects.sketchyBoil = boil;
      try {
        const view = render(<ScribbleBox minWidth={320} maxWidth={320} seed={632}
          animated fillStyle={fillStyle} roughness={2} bowing={1} boilIntensity={3}
          variationIntensity={6}>
          <p>Visible sketch fill</p>
        </ScribbleBox>);
        await waitFor(() => { expect(view.container.querySelectorAll('[data-boil-ink]')).toHaveLength(3); });
        const frames = Array.from(view.container.querySelectorAll<SVGGElement>('[data-boil-ink]'));
        expect(view.container.querySelectorAll('[data-role="base"]')).toHaveLength(1);
        expect(view.container.querySelectorAll('[data-frame]')).toHaveLength(1);
        const textures = frames.map(frame => frame.querySelector('[data-role="texture"]'));
        expect(textures.every(Boolean)).toBe(true);
        expect(textures.every(texture => !texture!.innerHTML.includes('NaN'))).toBe(true);
        expect(new Set(textures.map(texture => texture!.innerHTML)).size).toBeGreaterThan(1);
        expect(frames.every(frame => frame.querySelector('[data-role="outline"]') !== null)).toBe(true);
        const base = view.container.querySelector('[data-role="base"] > path');
        expect(base).not.toBeNull();
        expect(base!.getAttribute('d')).toBeTruthy();
        expect(base!.getAttribute('stroke')).toBe('none');
        const [targets] = boil.mock.calls.at(-1) ?? [];
        expect(targets).toEqual(frames);
        expect(view.container.textContent).toContain('Visible sketch fill');
      } finally {
        gsap.effects.sketchyBoil = original;
      }
    }
  );

  it('uses the exact canonical silhouette for rounded paper and textures across boil frames', async () => {
    const original = gsap.effects.sketchyBoil;
    gsap.effects.sketchyBoil = makeBoil();
    try {
      const { buildMessageShapePath } = await import('../utils/messageShapeOutline');
      const view = render(<ScribbleBox minWidth={320} maxWidth={320} seed={632}
        messageShape="rounded" padding={8} animated fillStyle="hachure" roughness={2}
        boilIntensity={4} variationIntensity={8}>
        <p>Align paper and ink</p>
      </ScribbleBox>);
      await waitFor(() => { expect(view.container.querySelectorAll('[data-boil-ink]')).toHaveLength(4); });
      const base = view.container.querySelector('[data-role="base"] > path');
      expect(base?.getAttribute('d')).toBe(buildMessageShapePath(320, 160, 'rounded', 8, 632));
      expect(view.container.querySelectorAll('[data-role="texture"]')).toHaveLength(4);
      const canonical = base!.getAttribute('d')!;
      expect(Array.from(view.container.querySelectorAll('[data-boil-shape]'), element => element.getAttribute('data-boil-shape')))
        .toEqual(Array(4).fill(canonical));
    } finally { gsap.effects.sketchyBoil = original; }
  });

  it('keeps the same running texture/outline boil and mounted message on a color-only edit', async () => {
    const original = gsap.effects.sketchyBoil;
    const kill = vi.fn();
    const boil = vi.fn<NonNullable<typeof gsap.effects.sketchyBoil>>(() => {
      const timeline = gsap.timeline({paused:true});
      vi.spyOn(timeline, 'kill').mockImplementation(() => { kill(); return timeline; });
      return timeline;
    });
    gsap.effects.sketchyBoil = boil;
    try {
      const props = { minWidth: 320, maxWidth: 320, animated: true, fillStyle: 'hachure' as const, seed: 11 };
      const view = render(<ScribbleBox {...props} strokeColor="#613a82" backgroundColor="#eacde7">
        <p>Persistent message</p>
      </ScribbleBox>);
      await waitFor(() => { expect(view.container.querySelectorAll('[data-boil-ink]')).toHaveLength(3); });
      const frames = Array.from(view.container.querySelectorAll('[data-boil-ink]'));
      const first = boil.mock.calls.length;
      const reveal = mocked.reveal.mock.calls.length;
      view.rerender(<ScribbleBox {...props} strokeColor="#2c6884" backgroundColor="#efdcbd">
        <p>Persistent message</p>
      </ScribbleBox>);
      expect(Array.from(view.container.querySelectorAll('[data-boil-ink]'))).toEqual(frames);
      expect(boil).toHaveBeenCalledTimes(first);
      expect(kill).not.toHaveBeenCalled();
      expect(mocked.reveal).toHaveBeenCalledTimes(reveal);
      expect(view.container.textContent).toContain('Persistent message');
    } finally {
      gsap.effects.sketchyBoil = original;
    }
  });

});
