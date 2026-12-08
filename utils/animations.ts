/**
 * GSAP Animation Utilities for Sketchy Chat
 * 
 * Theme-aware animations with binary config (light/dark).
 * Light seed colors default to paper-like movement; dark seed colors
 * default to dramatic, shadowy movement. All styles (electric, digital,
 * organic) are defined but currently mapped through the dark/light split
 * in getThemeAnimationConfig.
 */

import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { EasePack } from 'gsap/EasePack';
import type { EntryEffectConfig, ExitEffectConfig, BoilEffectConfig, AlertEffectConfig } from '../gsap-effects';
import { isDarkColor, normalizeHexColor } from './colors';
import { seededRandom } from './seededRandom';
import { decorativeBudget } from './decorativeMotion';
import {
  ENTRY_ANIMATION_BASE_DURATION,
  EXIT_ANIMATION_BASE_DURATION,
  BOIL_FRAME_DURATION,
} from '../constants/animationConstants';

// Register plugins
gsap.registerPlugin(useGSAP, EasePack);

// === THEME-AWARE ANIMATION CONFIGS ===
// Animations derive from the current seed color rather than named themes.

interface ThemeAnimationConfig {
  entryDuration: number;     // Base duration multiplier
  exitDuration: number;
  entryEase: string;
  exitEase: string;
  wobbleAmount: number;      // How much organic wobble (0-1)
  jitter: number;            // Hand-drawn jitter amount
  style: 'paper' | 'electric' | 'digital' | 'dramatic' | 'organic';
}

const LIGHT_THEME_ANIMATION_CONFIG: ThemeAnimationConfig = {
  entryDuration: 1.0,
  exitDuration: 0.9,
  entryEase: 'power2.out',
  exitEase: 'power2.in',
  wobbleAmount: 0.35,
  jitter: 0.2,
  style: 'paper',
};

const DARK_THEME_ANIMATION_CONFIG: ThemeAnimationConfig = {
  entryDuration: 0.85,
  exitDuration: 0.75,
  entryEase: 'power3.out',
  exitEase: 'power3.in',
  wobbleAmount: 0.2,
  jitter: 0.1,
  style: 'dramatic',
};

// Get animation config for a seed color.
const getThemeAnimationConfig = (themeColor: string): ThemeAnimationConfig => {
  const normalizedThemeColor = normalizeHexColor(themeColor, '#6750a4');
  return isDarkColor(normalizedThemeColor)
    ? DARK_THEME_ANIMATION_CONFIG
    : LIGHT_THEME_ANIMATION_CONFIG;
};

// === PAPER-LIKE CUSTOM EASINGS ===
export const customEases = {
  paperSlide: 'back.out(1.4)',
  paperUnfold: 'back.out(1.2)',
  organicFlow: 'sine.inOut',
  paperBounce: 'elastic.out(1.2, 0.45)',
  silk: 'power4.out',
  snap: 'back.out(1.7)',
  wobble: 'elastic.out(1, 0.3)',
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// GSAP normalizes effect targets through toArray before invoking the callback.
// Preserve the original fallback behavior for zero/NaN speed and intensity.
const effectNumber = (value: number | undefined, fallback: number): number =>
  value === undefined || value === 0 || Number.isNaN(value) ? fallback : value;
const effectTheme = (value: string | undefined): string =>
  value === undefined || value === '' ? '#6750a4' : value;

// === GSAP REGISTER EFFECTS ===

// 1. Entry Effect - Theme-aware
gsap.registerEffect({
  name: "sketchyEntry",
  effect: (targets: Element[], config: EntryEffectConfig) => {
    const tl = gsap.timeline();
    if (prefersReducedMotion()) return tl.set(targets, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0 });
    const themeColor = effectTheme(config.themeColor);
    const themeConfig = getThemeAnimationConfig(themeColor);
    const baseDuration = ENTRY_ANIMATION_BASE_DURATION * themeConfig.entryDuration;
    const duration = baseDuration / (effectNumber(config.speed, 1));
    const preset = config.preset ?? 'paper-slide';

    switch (preset) {
      case 'paper-slide': {
        const seed=config.messageId ?? 'paper-slide';
        const startY=(seededRandom(seed+'y')-.5)*6;
        const startRot=-1.8+(seededRandom(seed+'rot')-.5)*1.4;
        tl.fromTo(targets,
          {x:-42,y:startY,rotation:startRot,scale:.985,autoAlpha:1},
          {x:2,y:0,rotation:.5,scale:1,duration:duration*.72,ease:'power2.out'}
        ).to(targets,{x:0,rotation:0,duration:duration*.28,ease:'sine.out'});
        break;
      }

      case 'handwritten': {
        const seed=config.messageId ?? 'handwritten';
        tl.fromTo(targets,
          {y:4,rotation:-.7,autoAlpha:1},
          {y:0,rotation:0,duration:duration*.45,ease:'sine.out'}
        );
        const strokes=targets.at(0)?.querySelectorAll('.message-content span, .message-content img');
        if(strokes && strokes.length > 0){
          strokes.forEach((el,i)=>{ gsap.set(el,{
            autoAlpha:.12,
            x:(seededRandom(seed+'x'+String(i))-.5)*5,
            y:(seededRandom(seed+'y'+String(i))-.5)*3,
            rotation:(seededRandom(seed+'r'+String(i))-.5)*3,
          }); });
          tl.to(strokes,{autoAlpha:1,x:0,y:0,rotation:0,duration:.12,stagger:{each:.022,from:'start'},ease:'sine.out'},'-=.12');
        }
        break;
      }

      case 'stamp': {
        const seed=config.messageId ?? 'stamp';
        const rotation=(seededRandom(seed+'rot')-.5)*5;
        tl.fromTo(targets,
          {scale:1.12,y:-2,rotation,autoAlpha:1,transformOrigin:'center center'},
          {scale:.985,y:1,rotation:rotation*-.22,duration:duration*.65,ease:'power2.out'}
        ).to(targets,{scale:1,y:0,rotation:0,duration:duration*.35,ease:'sine.out'});
        break;
      }

      case 'wobble': {
        const seed=config.messageId ?? 'wobble';
        const direction=seededRandom(seed+'dir')>.5?1:-1;
        tl.fromTo(targets,
          {x:-6,y:3,rotation:direction*4,scale:.99,autoAlpha:1},
          {x:1,y:0,rotation:direction*-1.5,scale:1,duration:duration*.55,ease:'power2.out'}
        ).to(targets,{x:0,rotation:direction*.65,duration:duration*.2,ease:'sine.inOut'})
         .to(targets,{rotation:0,duration:duration*.25,ease:'sine.out'});
        break;
      }

      case 'drop': {
        const seed=config.messageId ?? 'drop';
        const rotation=(seededRandom(seed+'rot')-.5)*4;
        tl.fromTo(targets,
          {y:-28,rotation,autoAlpha:1},
          {y:2,rotation:rotation*-.25,duration:duration*.72,ease:'power2.out'}
        ).to(targets,{y:0,rotation:0,duration:duration*.28,ease:'sine.out'});
        break;
      }

      case 'fold': {
        tl.fromTo(targets,
          {scaleY:.18,scaleX:.97,skewX:-2.5,autoAlpha:1,transformOrigin:'top center'},
          {scaleY:1.03,scaleX:1.01,skewX:.5,duration:duration*.7,ease:'power2.out'}
        ).to(targets,{scaleY:1,scaleX:1,skewX:0,duration:duration*.3,ease:'sine.out'});
        break;
      }

      case 'typewriter': {
        tl.set(targets,{autoAlpha:1});
        const children=targets.at(0)?.querySelectorAll('.message-content span, .message-content img');
        if(children && children.length > 0){
          gsap.set(children,{autoAlpha:0});
          tl.to(children,{autoAlpha:1,duration:.05,ease:'none',stagger:.035});
        }
        break;
      }

      case 'none':
      default:
        tl.set(targets,{autoAlpha:1});
    }
    return tl;
  },
  defaults: { preset: 'paper-slide', speed: 1, themeColor: '#6750a4' },
  extendTimeline: true
});

// 2. Exit Effect - Theme-aware
gsap.registerEffect({
  name: "sketchyExit",
  effect: (targets: Element[], config: ExitEffectConfig) => {
    const tl = gsap.timeline({ onComplete: config.onComplete });
    if (prefersReducedMotion()) return tl.to(targets, { autoAlpha: 0, duration: 0.01 });
    const themeColor = effectTheme(config.themeColor);
    const themeConfig = getThemeAnimationConfig(themeColor);
    const baseDuration = EXIT_ANIMATION_BASE_DURATION * themeConfig.exitDuration;
    const duration = baseDuration / (effectNumber(config.speed, 1));
    const preset = config.preset ?? 'fade';

    switch (preset) {
      case 'fade': {
        const seed=config.messageId ?? 'fade';
        const rotation=(seededRandom(seed+'rot')-.5)*1.2;
        const x=(seededRandom(seed+'x')-.5)*4;
        tl.to(targets,{autoAlpha:0,x,y:-5,rotation,duration,ease:'sine.in'});
        break;
      }

      case 'slide': {
        const seed=config.messageId ?? 'slide';
        const y=(seededRandom(seed+'y')-.5)*6;
        const rotation=1.5+seededRandom(seed+'rot')*2;
        tl.to(targets,{x:56,y,rotation,autoAlpha:.08,duration,ease:'power2.in'});
        break;
      }

      case 'crumple': {
        const seed=config.messageId ?? 'crumple';
        const r1=(seededRandom(seed+'r1')-.5);
        const r2=(seededRandom(seed+'r2')-.5);
        tl.to(targets,{scaleX:.86,scaleY:.94,rotation:r1*4,duration:duration*.28,ease:'power1.in'})
          .to(targets,{scaleX:.58,scaleY:.72,rotation:r2*8,skewX:r1*7,y:4,duration:duration*.42,ease:'power2.in'})
          .to(targets,{scale:.24,autoAlpha:0,y:14,rotation:(r1+r2)*10,duration:duration*.3,ease:'power1.in'});
        break;
      }

      case 'wipe': {
        tl.to(targets,{clipPath:'inset(0 100% 0 0)',x:4,autoAlpha:.25,duration:duration*1.05,ease:'power2.inOut'})
          .set(targets,{autoAlpha:0});
        break;
      }

      case 'float': {
        const seed=config.messageId ?? 'float';
        const x=(seededRandom(seed+'x')-.5)*16;
        const rotation=(seededRandom(seed+'rot')-.5)*5;
        tl.to(targets,{x,y:-26,rotation,scale:.99,autoAlpha:0,duration:duration*1.1,ease:'sine.inOut'});
        break;
      }

      case 'none':
      default:
        tl.set(targets,{autoAlpha:0});
    }
    return tl;
  },
  defaults: { preset: 'fade', speed: 1, themeColor: '#6750a4' },
  extendTimeline: true
});

// 3. Boil Effect (supports both transform jitter and frame cycling)
gsap.registerEffect({
  name: "sketchyBoil",
  effect: (targets: Element[], config: BoilEffectConfig) => {
    const intensity = effectNumber(config.intensity, 5);
    const speed = effectNumber(config.speed, 1);
    const isFrames = config.isFrames ?? false;
    const themeColor = effectTheme(config.themeColor);
    const themeConfig = getThemeAnimationConfig(themeColor);
    
    // Adjust intensity based on theme style
    const adjustedIntensity = themeConfig.style === 'paper' 
      ? intensity * (1 + themeConfig.jitter)  // More jitter for paper
      : themeConfig.style === 'digital'
      ? Math.max(1, intensity * 0.3)          // Less jitter for digital
      : intensity;
    
    if (isFrames) {
      const tl = gsap.timeline({ repeat: -1 });
      const frameDuration = 1 / ((6 + adjustedIntensity) * Math.max(0.1, speed));
      gsap.set(targets, { autoAlpha: 0 });
      gsap.set(targets[0], { autoAlpha: 1 });
      targets.forEach((frame, i) => {
        tl.set(targets, { autoAlpha: 0 }, i * frameDuration)
          .set(frame, { autoAlpha: 1 }, i * frameDuration);
      });
      // Give the final ink drawing a full hold before the timeline repeats.
      tl.set(targets[targets.length - 1], { autoAlpha: 1 }, targets.length * frameDuration);
      return tl;
    } else {
      const normalizedIntensity = adjustedIntensity / 10;
      // Intentional: Math.random() here gives natural frame-to-frame jitter variation.
      // Unlike entry/exit effects this is a continuous animation where determinism
      // would look repetitive. seededRandom would produce identical jitter per refresh.
      return gsap.to(targets, {
        rotation: () => (Math.random() - 0.5) * normalizedIntensity * 10,
        x: () => (Math.random() - 0.5) * normalizedIntensity * 5,
        y: () => (Math.random() - 0.5) * normalizedIntensity * 5,
        duration: BOIL_FRAME_DURATION / speed,
        ease: 'none',
        yoyo: true,
        repeat: -1,
        stagger: { each: 0.05, from: 'random' }
      });
    }
  },
  defaults: { intensity: 5, speed: 1, isFrames: false, themeColor: '#6750a4' },
  extendTimeline: true
});

// 4. Alert Effect
gsap.registerEffect({
  name: "sketchyAlert",
  effect: (targets: Element[], config: AlertEffectConfig) => {
    const tl = gsap.timeline();
    if (prefersReducedMotion()) return tl.set(targets, { autoAlpha: 1 }).to(targets, { autoAlpha: 0, duration: 0.01 }, '+=5');
    const type = config.type ?? 'follow';
    const themeColor = effectTheme(config.themeColor);
    const themeConfig = getThemeAnimationConfig(themeColor);

    switch (type) {
      case 'raid':
        if (themeConfig.style === 'paper') {
          tl.fromTo(targets, { y: -100, scale: 1.5, opacity: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.8, ease: customEases.paperSlide })
            .to(targets, { rotation: 2, duration: 0.2, ease: 'sine.inOut' })
            .to(targets, { rotation: -2, duration: 0.2, ease: 'sine.inOut' })
            .to(targets, { rotation: 0, duration: 0.2, ease: 'sine.out' });
        } else {
          tl.fromTo(targets, { y: -200, scale: 2, autoAlpha: 0, rotation: 10 }, { y: 0, scale: 1, autoAlpha: 1, rotation: 0, duration: 0.8, ease: 'bounce.out' })
            .to(targets, { scale: 1.05, duration: 0.3, repeat: 3, yoyo: true, ease: 'sine.inOut' });
        }
        break;
      case 'bits':
        if (themeConfig.style === 'paper') {
          tl.fromTo(targets, { scale: 0.5, opacity: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: customEases.paperUnfold });
        } else {
          tl.fromTo(targets, { scale: 0, autoAlpha: 0, rotation: -180 }, { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.6, ease: customEases.paperBounce })
            .to(targets, { filter: 'brightness(1.2)', duration: 0.2, repeat: 5, yoyo: true }, '-=0.3');
        }
        break;
      case 'sub':
        if (themeConfig.style === 'paper') {
          tl.fromTo(targets, { y: 20, opacity: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: customEases.organicFlow });
        } else {
          tl.fromTo(targets, { scale: 0.5, opacity: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: customEases.snap })
            .to(targets, { scale: 1.1, duration: 0.3, repeat: 2, yoyo: true, ease: 'power2.inOut' });
        }
        break;
      default:
        tl.fromTo(targets, { y: 20, opacity: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: themeConfig.entryEase });
    }

    // Auto-hide alert
    tl.to(targets, { autoAlpha: 0, scale: 0.8, y: -30, duration: 0.4, ease: themeConfig.exitEase }, '+=5');
    return tl;
  },
  defaults: { type: 'follow', themeColor: '#6750a4' },
  extendTimeline: true
});

// === PERFORMANCE MONITORING ===

export const setupGSAPPerformanceMonitoring = () => {
  gsap.ticker.lagSmoothing(1000);
  
  const monitor = (_time: number, deltaTime: number) => {
    if (typeof document !== 'undefined' && document.hidden) {
      decorativeBudget.reset();
      return;
    }
    decorativeBudget.sample(deltaTime);
  };
  gsap.ticker.add(monitor);
  return () => {
    gsap.ticker.remove(monitor);
    decorativeBudget.reset();
  };
};

// === UTILITY FUNCTIONS ===

export const animateSketchyPath = (
  path: SVGPathElement,
  duration = 0.6,
  ease = 'power2.out'
): gsap.core.Tween => {
  const length = path.getTotalLength();
  gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
  return gsap.to(path, { strokeDashoffset: 0, duration, ease });
};
