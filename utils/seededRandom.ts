/**
 * Deterministic seeded pseudo-random number generator.
 *
 * Uses FNV-1a hash variant to produce a float in [0, 1) from
 * a string seed. Same seed always produces the same result.
 *
 * Previously duplicated as a local function in ChatMessageItem.
 */
export const seededRandom = (seed: string): number => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h = ((h ^ (h >>> 16)) * 0x45d9f3b) >>> 0;
  h = ((h ^ (h >>> 16)) * 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 0xFFFFFFFF;
};
