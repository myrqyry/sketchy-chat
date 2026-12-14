import { describe, expect, it } from 'vitest';
import { buildEventInkFrames, resolveEventInkFrameCount } from './eventInk';

describe('event ink', () => {
  it('builds distinct seeded Rough ink drawings for both filled and outlined art', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const source = document.createElementNS(svg.namespaceURI, 'g') as SVGGElement;
    source.innerHTML = '<path d="M8 8 L80 9 L75 60 Z" fill="#a73c30"/><circle cx="44" cy="30" r="12" fill="none" stroke="#ffffff"/>';
    const frames = buildEventInkFrames(svg, source, {seed:42, count:3, roughness:2, bowing:1, intensity:4, ink:'#302c27'});
    expect(frames).toHaveLength(3);
    expect(frames.every(frame => frame.querySelectorAll('path').length >= 3)).toBe(true);
    expect(new Set(frames.map(frame => frame.innerHTML)).size).toBe(3);
    expect(frames[0].innerHTML).toBe(buildEventInkFrames(svg,source,{seed:42,count:3,roughness:2,bowing:1,intensity:4,ink:'#302c27'})[0].innerHTML);
    expect(frames.every(frame => !frame.innerHTML.includes('NaN'))).toBe(true);
  });
  it('bounds drawing frames and retains static rough artwork with motion disabled', () => {
    expect(resolveEventInkFrameCount(true, 100)).toBe(4);
    expect(resolveEventInkFrameCount(true, 1)).toBe(2);
    expect(resolveEventInkFrameCount(false, 10)).toBe(1);
    expect(resolveEventInkFrameCount(true, 0)).toBe(1);
  });
});
