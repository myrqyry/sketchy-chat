import type { AnimationPreset, ExitAnimation, SystemEvent } from './types';

interface EffectConfig {
  themeColor?: string;
  speed?: number;
  messageId?: string;
}
export interface EntryEffectConfig extends EffectConfig { preset?: AnimationPreset }
export interface ExitEffectConfig extends EffectConfig { preset?: ExitAnimation; onComplete?: () => void }
export interface BoilEffectConfig extends EffectConfig { intensity?: number; isFrames?: boolean }
export interface AlertEffectConfig extends EffectConfig { type?: SystemEvent['type'] }

// The GSAP registry is dynamically populated; declare only our own effects.
// Keep optional entries because consumers intentionally handle missing registration.
declare global {
  namespace gsap {
    interface EffectsMap {
      sketchyEntry?: (targets: TweenTarget, config?: EntryEffectConfig) => core.Timeline;
      sketchyExit?: (targets: TweenTarget, config?: ExitEffectConfig) => core.Timeline;
      sketchyBoil?: (targets: TweenTarget, config?: BoilEffectConfig) => core.Timeline | core.Tween;
      sketchyAlert?: (targets: TweenTarget, config?: AlertEffectConfig) => core.Timeline;
    }
  }
}
