import { getDefaultImageRoughSettings, type ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

export type ImageKind = 'emote' | 'badge';
export type ImagePresetName = 'noto' | 'soft' | 'bold' | 'fine';

export interface ImageRoughProfile {
  roughness: number;
  fillWeight: number;
  roughOptions: ImageRoughSettings;
}

/** Tuned for full-color facial detail at emote size, independent from message boxes. */
const EMOTE_NOTO: ImageRoughProfile = {
  roughness: 1.4,
  fillWeight: 1.5,
  roughOptions: { ...getDefaultImageRoughSettings(), hachureGap: 1.5 },
};

/** Restrained lines at tiny badge sizes. No extra enclosing silhouette. */
const BADGE_FINE: ImageRoughProfile = {
  roughness: 1,
  fillWeight: 0.8,
  roughOptions: {
    ...getDefaultImageRoughSettings(),
    bowing: 1.5,
    hachureGap: 3,
    curveStepCount: 12,
    disableMultiStroke: true,
    disableMultiStrokeFill: true,
  },
};

export function getImageRoughPreset(kind: ImageKind, preset: ImagePresetName): ImageRoughProfile {
  const base = kind === 'badge' ? BADGE_FINE : EMOTE_NOTO;
  if (preset === 'fine' || preset === 'noto') {
    return { ...base, roughOptions: { ...base.roughOptions } };
  }
  if (preset === 'soft') {
    return {
      roughness: kind === 'badge' ? 0.7 : 1.1,
      fillWeight: kind === 'badge' ? 0.7 : 1.2,
      roughOptions: {
        ...base.roughOptions,
        bowing: 1,
        hachureGap: kind === 'badge' ? 4 : 2.5,
        fillStyle: 'hachure',
        disableMultiStroke: true,
        disableMultiStrokeFill: true,
      },
    };
  }
  return {
    roughness: kind === 'badge' ? 1.8 : 2.5,
    fillWeight: kind === 'badge' ? 1 : 2,
    roughOptions: {
      ...base.roughOptions,
      bowing: 3.5,
      hachureGap: kind === 'badge' ? 4 : 6,
      fillStyle: 'cross-hatch',
      disableMultiStroke: false,
      disableMultiStrokeFill: false,
    },
  };
}

/** Prior releases derived badge roughness from message roughness and shared all image options. */
export function mergeLegacyBadgeSettings(
  messageRoughness: number,
  sharedOptions: ImageRoughSettings,
): { roughness: number; roughOptions: ImageRoughSettings } {
  return {
    roughness: (Number.isFinite(messageRoughness) ? messageRoughness : 2) + 0.4,
    roughOptions: { ...sharedOptions },
  };
}
