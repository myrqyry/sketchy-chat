import { LOW_FPS_THRESHOLD, RECOVERY_FPS_THRESHOLD, LOW_FPS_TRIGGER_FRAMES, BOIL_THROTTLE_FACTOR } from '../constants/animationConstants';

interface Rate { timeScale(): number; timeScale(value: number): unknown; }

/** Adaptive budget for explicitly registered decorative timelines only. */
export function createMotionBudget() {
  const rates = new Map<Rate, number>();
  let slow = false, low = 0, high = 0;
  const apply = (value: boolean) => {
    if (slow === value) return;
    slow = value;
    for (const [animation, rate] of rates) animation.timeScale(rate * (slow ? BOIL_THROTTLE_FACTOR : 1));
  };
  return {
    add(animation: Rate) {
      if (rates.has(animation)) return () => {};
      const rate = animation.timeScale();
      rates.set(animation, rate);
      if (slow) animation.timeScale(rate * BOIL_THROTTLE_FACTOR);
      return () => { if (rates.delete(animation)) animation.timeScale(rate); };
    },
    sample(deltaMs: number) {
      if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
      const fps = 1000 / deltaMs;
      low = fps < LOW_FPS_THRESHOLD ? low + 1 : 0;
      high = fps > RECOVERY_FPS_THRESHOLD ? high + 1 : 0;
      if (low >= LOW_FPS_TRIGGER_FRAMES) apply(true);
      if (high >= LOW_FPS_TRIGGER_FRAMES) apply(false);
    },
    reset() { apply(false); low = high = 0; },
  };
}
export const decorativeBudget = createMotionBudget();

interface Motion { pause(): unknown; resume(): unknown; staticPose(): unknown; }
export function bindDecorativeMotion(motion: Motion, subscribe: (listener: (active: boolean) => void) => () => void) {
  motion.pause();
  const unsubscribe = subscribe(active => {
    if (active) motion.resume();
    else { motion.pause(); motion.staticPose(); }
  });
  return () => { unsubscribe(); motion.pause(); };
}

/** Observe only decorative ink and doodle timelines; do not pause entry/exit. */
export function observeDecorativeMotion(element: HTMLElement, motion: Motion) {
  const doc = element.ownerDocument;
  const win = doc.defaultView;
  const media = win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  let visible = !win?.IntersectionObserver;
  return bindDecorativeMotion(motion, update => {
    const reconcile = () => { update(visible && !doc.hidden && !media?.matches); };
    const observer = win?.IntersectionObserver ? new win.IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      reconcile();
    }) : undefined;
    observer?.observe(element);
    doc.addEventListener('visibilitychange', reconcile);
    media?.addEventListener?.('change', reconcile);
    reconcile();
    return () => {
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', reconcile);
      media?.removeEventListener?.('change', reconcile);
    };
  });
}
