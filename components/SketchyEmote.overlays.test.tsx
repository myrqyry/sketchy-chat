import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('SketchyEmote overlay composition', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('keeps 7TV overlay images inside the animated Rough.js emote container', async () => {
    // GSAP subscribes to motion preferences during module initialization.
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { default: SketchyEmote } = await import('./SketchyEmote');
    const html = renderToStaticMarkup(
      <SketchyEmote
        src="https://example.com/base.webp"
        alt="Base"
        width={32}
        height={32}
        overlayLayers={[
          { src: 'https://example.com/hat.webp', alt: 'Hat' },
          { src: 'https://example.com/eyes.webp', alt: 'Eyes' },
        ]}
        overlaySources={{}}
        overlayLoading={new Set()}
      />,
    );
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const base = doc.querySelector('img[alt="Base"]');
    expect(base).not.toBeNull();
    const wrapper = base?.parentElement;
    expect(wrapper?.querySelectorAll('[data-emote-overlay]')).toHaveLength(2);
    expect(wrapper?.querySelectorAll('[data-emote-overlay] img')).toHaveLength(2);
    expect(wrapper?.getAttribute('style')).toContain('scaleX(0)');
    // An undecorated emote should have no separate shape overlay at all.
    expect(wrapper?.querySelector('svg')).toBeNull();
  });
  it('uses BTTV wide dimensions (four times normal emote width), not FFZ GrowX dimensions', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {},
    }));
    const { default: SketchyEmote } = await import('./SketchyEmote');
    const html = renderToStaticMarkup(
      <SketchyEmote src="/lul.png" alt="LUL" width={28} height={28}
        ffzEffects={8} wideScale={4} />,
    );
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const img = doc.querySelector('img[alt="LUL"]');
    expect(img?.closest('span[style*="scaleX(0)"]')?.getAttribute('style'))
      .toContain('width:112px');
  });

  it('keeps unconverted animation moving without a substitute filter', async () => {
    const { default: SketchyEmote } = await import('./SketchyEmote');
    const html=renderToStaticMarkup(
      <SketchyEmote src="/wide.gif" alt="Wide" width={90} height={30}
        liveSketch={true} sketchFrame={true} animated={false} />,
    );
    const doc=new DOMParser().parseFromString(html,'text/html');
    const img=doc.querySelector('img[alt="Wide"]')!;
    expect(img.getAttribute('src')).toBe('/wide.gif');
    expect(img.hasAttribute('data-unconverted-artwork')).toBe(true);
    expect(img.getAttribute('style')).not.toContain('filter:');
    const wrapper=img.closest('span[style*="width:90px"]')!;
    expect(wrapper.getAttribute('style')).toContain('height:30px');
    expect(wrapper.querySelector('feTurbulence')).toBeNull();
    expect(wrapper.querySelector('feDisplacementMap')).toBeNull();
    expect(wrapper.querySelector('svg[style*="opacity:1"]')).not.toBeNull();
  });

  it('keeps unconverted animated overlay layers moving without changing static base art', async () => {
    const { default: SketchyEmote } = await import('./SketchyEmote');
    const html=renderToStaticMarkup(
      <SketchyEmote src="/still.png" alt="Still Base" width={48} height={20}
        animated={false} sketchFrame
        overlayLayers={[{src:'/moving.gif',alt:'Animated Hat'}]}
        overlaySources={{'/moving.gif':{dataUrl:'/moving.gif',width:48,height:20,liveSketch:true}}}
        overlayLoading={new Set()}/>,
    );
    const doc=new DOMParser().parseFromString(html,'text/html');
    const base=doc.querySelector('img[alt="Still Base"]')!;
    const animatedLayer=doc.querySelector('[data-emote-overlay] img')!;
    expect(base.getAttribute('style')).not.toContain('filter:');
    expect(animatedLayer.getAttribute('src')).toBe('/moving.gif');
    expect(animatedLayer.hasAttribute('data-unconverted-artwork')).toBe(true);
    expect(animatedLayer.getAttribute('style')).not.toContain('filter:');
    expect(doc.querySelector('feDisplacementMap')).toBeNull();
  });

  it('renders real FFZ visual effect planes inside the animated Rough.js container', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {},
    }));
    const { default: SketchyEmote } = await import('./SketchyEmote');
    const html = renderToStaticMarkup(
      <SketchyEmote src="/base.png" alt="Base" width={32} height={32}
        ffzEffects={1 | 8 | 2 | 2048 | 8192}
        overlayLayers={[{ src: '/hat.png', alt: 'Hat' }]}
        overlaySources={{}} overlayLoading={new Set()} />,
    );
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const img = doc.querySelector('img[alt="Base"]');
    expect(img).not.toBeNull();
    const container = img?.closest('span[style*="scaleX(0)"]');
    expect(container?.getAttribute('style')).toContain('width:64px');
    expect(container?.querySelector('.ffz-fx-rainbow')).not.toBeNull();
    expect(container?.querySelector('.ffz-fx-hyper-shake')).not.toBeNull();
    expect(container?.querySelectorAll('[data-emote-overlay]')).toHaveLength(1);
  });

});
