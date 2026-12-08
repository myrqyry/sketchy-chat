import type {AnimationPreset,ExitAnimation} from '../types';

const ENTRY_MIGRATIONS:Record<string,AnimationPreset>={
  'paper-slide':'paper-slide', handwritten:'handwritten', stamp:'stamp', wobble:'wobble',
  drop:'drop', fold:'fold', typewriter:'typewriter', none:'none',
  bouncy:'paper-slide', smooth:'paper-slide', glitch:'paper-slide',
  chaotic:'wobble', wave:'wobble', swing:'wobble',
  pop:'stamp', morph:'stamp', pulse:'stamp', zoom:'stamp',
  flip:'fold',
};
const EXIT_MIGRATIONS:Record<string,ExitAnimation>={
  fade:'fade', slide:'slide', crumple:'crumple', wipe:'wipe', float:'float', none:'none',
  burn:'wipe', explode:'crumple', dissolve:'fade', shrink:'crumple', swirl:'float', implosion:'crumple',
};

export function normalizeAnimationPreset(value:unknown,fallback:AnimationPreset='paper-slide'):AnimationPreset{
  return typeof value==='string' ? ENTRY_MIGRATIONS[value] ?? fallback : fallback;
}
export function normalizeExitAnimation(value:unknown,fallback:ExitAnimation='crumple'):ExitAnimation{
  return typeof value==='string' ? EXIT_MIGRATIONS[value] ?? fallback : fallback;
}
