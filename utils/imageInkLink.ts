import type { AppSettings } from '../types';
import type { ImageRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';

export interface ImageInkProfile {
  roughness: number;
  fillWeight: number;
  roughOptions: ImageRoughSettings;
}

/** Unicode emoji already share the emote conversion pipeline. When linked,
 * badges use the same ink parameters but keep their no-outline policy and
 * independent size/stroke-width controls. Original badge values are retained. */
export const resolveBadgeInk = (settings: Pick<AppSettings,
  'linkImageRoughSettings' | 'emoteRoughness' | 'emoteFillWeight' | 'imageRoughOptions' |
  'badgeRoughness' | 'badgeFillWeight' | 'badgeRoughOptions'>): ImageInkProfile =>
  settings.linkImageRoughSettings ? {
    roughness: settings.emoteRoughness,
    fillWeight: settings.emoteFillWeight,
    roughOptions: settings.imageRoughOptions,
  } : {
    roughness: settings.badgeRoughness,
    fillWeight: settings.badgeFillWeight,
    roughOptions: settings.badgeRoughOptions,
  };

/** Preserve independent badge profile for future unlink; edits in linked mode
 * apply to the canonical emote profile and are immediately read by badges. */
export const updateLinkedInk = (settings: AppSettings, profile: ImageInkProfile): AppSettings => ({
  ...settings,
  emoteRoughness: profile.roughness,
  emoteFillWeight: profile.fillWeight,
  imageRoughOptions: profile.roughOptions,
});
