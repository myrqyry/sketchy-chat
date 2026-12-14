import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import type { AppSettings } from '../types';
import { buildEventInkFrames, resolveEventInkFrameCount } from '../utils/eventInk';
import { decorativeBudget, observeDecorativeMotion } from '../utils/decorativeMotion';

/** One bounded clock for every illustration and surface of a mounted alert. */
export function useEventInk(root: RefObject<HTMLDivElement | null>, id: string, settings: AppSettings) {
  const { animateScribble, boilIntensity, roughness, bowing, animationSpeed, boilFrequency, variationIntensity } = settings;
  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    const count = resolveEventInkFrameCount(animateScribble, boilIntensity);
    const seed = Array.from(id).reduce((hash, ch) => (Math.imul(hash,31) + ch.charCodeAt(0)) >>> 0, 17) % 100000;
    const groups: SVGGElement[][] = Array.from({length:count}, () => []);
    const outputs: SVGGElement[] = [];
    host.querySelectorAll<SVGSVGElement>('svg[data-event-ink]').forEach((svg, index) => {
      const source = svg.querySelector<SVGGElement>('[data-event-ink-source]');
      const output = svg.querySelector<SVGGElement>('[data-event-ink-output]');
      if (!source || !output) return;
      const ink = svg.getAttribute('data-event-ink') ?? '#302c27';
      const frames = buildEventInkFrames(svg, source, {seed:seed + index * 541,count,roughness,bowing,intensity:boilIntensity,ink,variation:variationIntensity});
      output.replaceChildren(...frames);
      outputs.push(output);
      frames.forEach((frame,i) => groups[i].push(frame));
    });
    const show = (index: number) => {
      groups.forEach((frames,i) => { frames.forEach(frame => {frame.style.visibility = i === index ? 'visible' : 'hidden';}); });
    };
    show(0);
    let cleanup: (() => void) | undefined;
    if (count > 1 && outputs.length > 0) {
      const duration = 1 / Math.max(2, Math.min(16, (4 + boilFrequency) * animationSpeed));
      const timeline = gsap.timeline({repeat:-1, paused:true});
      groups.forEach((_, i) => { timeline.call(() => {show(i);},[],i * duration); });
      timeline.call(() => {show(0);},[],count * duration);
      const releaseBudget = decorativeBudget.add(timeline);
      const releaseObserver = observeDecorativeMotion(host,{pause:()=>timeline.pause(),resume:()=>timeline.resume(),staticPose:()=>{timeline.pause(0);show(0);}});
      cleanup = () => {releaseObserver();releaseBudget();timeline.kill();};
    }
    return () => {cleanup?.();outputs.forEach(output => {output.replaceChildren();});};
  }, [root,id,animateScribble,boilIntensity,roughness,bowing,animationSpeed,boilFrequency,variationIntensity]);
}
