/** BTTV chat prefix flags (verified from night/betterttv source, October 2026). */
export const BTTV_EFFECT_FLAGS = {
  flipX: 2, flipY: 4, wide: 8,
  cursed: 1 << 17, rotateLeft: 1 << 18, rotateRight: 1 << 19,
  party: 1 << 20, shake: 1 << 21,
} as const;

export const BTTV_PREFIX_FLAGS: Readonly<Record<string, number>> = {
  'w!': BTTV_EFFECT_FLAGS.wide,
  'h!': BTTV_EFFECT_FLAGS.flipX,
  'v!': BTTV_EFFECT_FLAGS.flipY,
  'c!': BTTV_EFFECT_FLAGS.cursed,
  'l!': BTTV_EFFECT_FLAGS.rotateLeft,
  'r!': BTTV_EFFECT_FLAGS.rotateRight,
  'p!': BTTV_EFFECT_FLAGS.party,
  's!': BTTV_EFFECT_FLAGS.shake,
};
