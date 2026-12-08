import gsap from 'gsap';
import type { DeleteAnimationStyle } from '../types';

/** Short, one-shot transforms only: never animate height or layout scroll. */
export function animateDeletion(
  element: HTMLElement,
  style: DeleteAnimationStyle,
  speed: number,
  done: () => void,
): gsap.core.Timeline {
  const duration = 1 / Math.max(0.2, speed);
  const mask = element.querySelector<HTMLElement>('[data-delete-mask]');
  const lines = element.querySelectorAll<SVGPathElement>('[data-delete-line]');
  const timeline = gsap.timeline({ onComplete: done });
  if (style === 'scribble') {
    timeline
      .fromTo(lines, { strokeDashoffset: 180 }, {
        strokeDashoffset: 0, duration: 0.13 * duration,
        stagger: 0.05 * duration, ease: 'power2.out',
      })
      .to(element, {
        x: 8, autoAlpha: 0, duration: 0.13 * duration,
        ease: 'power2.in',
      }, '+=0.02');
  } else {
    // Crumple like a paper scrap, leaving the layout untouched until removal.
    timeline
      .fromTo(mask, { rotation: 0, scale: 1 }, {
        rotation: -9, scale: 0.85, duration: 0.12 * duration,
        ease: 'power2.in',
      })
      .to(element, {
        rotation: 17, scaleX: 0.08, scaleY: 0.36,
        autoAlpha: 0, duration: 0.20 * duration,
        transformOrigin: 'center center', ease: 'power3.in',
      });
  }
  return timeline;
}
