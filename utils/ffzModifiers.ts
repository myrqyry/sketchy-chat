import type { Emote } from '@myrqyry/chatbus';

/** Public FFZ v1 modifier_flags contract. The Hidden bit is not a visual effect. */
export const FFZ_EFFECT_FLAGS = {
  flipX: 2, flipY: 4, growX: 8,
  rainbow: 2048, hyperRed: 4096, hyperShake: 8192,
  cursed: 16384, jam: 32768, bounce: 65536,
} as const;

export const FFZ_SUPPORTED_EFFECTS = Object.values(FFZ_EFFECT_FLAGS)
  .reduce((mask, flag) => mask | flag, 0);

/**
 * Published Chatbus versions retain the official FFZ API record in raw.
 * Prefer Chatbus normalized modifierFlags when this downstream pin advances.
 */
export function ffzEffectFlagsFromEmote(emote: Pick<Emote, 'provider' | 'raw'>): number {
  if (emote.provider !== 'ffz') return 0;
  const future = emote as typeof emote & { modifierFlags?: unknown };
  const raw = emote.raw && typeof emote.raw === 'object' && !Array.isArray(emote.raw)
    ? (emote.raw as Record<string, unknown>).modifier_flags
    : undefined;
  const value = future.modifierFlags ?? raw;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return 0;
  return value & FFZ_SUPPORTED_EFFECTS;
}
