import {normalizeEmoteFrameThreshold} from './emoteFramePolicy';
import { normalizeLocalStickers } from './localStickers';
import { validatePremiumStyle } from './portablePreset';
import { normalizePrintMaterial } from './printMaterials';
import { AppSettings } from '../types';
import { getPresetRoughSettings, normalizeRoughSettings } from '../vendor/svg-roughifier/src/roughSettings';
import { mergeLegacyBadgeSettings } from './imageRoughProfiles';
import { normalizeChatFont } from '../constants/chatFonts';
import {normalizeAnimationPreset,normalizeExitAnimation} from './animationCuration';

const NUMERIC_ARRAY_KEYS = new Set(['customStrokeDash', 'fillLineDash'] as (keyof AppSettings)[]);

const CURRENT_VERSION = 2;
const SETTINGS_KEY = 'scribble-settings-v2';

export const LEGACY_THEME_COLOR_MAP: Record<string, string> = {
  light: '#6750a4',
  dark: '#7c4dff',
  neon: '#00ff9d',
  sepia: '#8d6e63',
  terminal: '#00c853',
  blueprint: '#1e88e5',
  chalk: '#8bc34a',
  coffee: '#a1887f',
  midnight: '#5e5ce6',
  sunset: '#ff7043',
  forest: '#2e7d32',
  lavender: '#8e79ff',
  sakura: '#ec407a',
  ocean: '#0288d1',
  retro: '#ff4fc3',
  arctic: '#4fc3f7',
  coral: '#ff6f61',
  parchment: '#8d6e63',
};

/**
 * Load saved settings from localStorage
 */
export function loadSettings(defaults: AppSettings): AppSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (!saved) return defaults;

    const parsed = JSON.parse(saved) as Partial<AppSettings> & { theme?: string; version?: number };
    return migrateSettings(parsed, defaults);
  } catch (error) {
    console.warn('Failed to parse saved settings. Falling back to defaults.', error);
    return defaults;
  }
}

/**
 * Migrate settings across versions, preserving valid fields
 * Does NOT reset on version mismatch unless data is unreadable
 */
function migrateSettings(parsed: Partial<AppSettings> & { theme?: string; version?: number }, defaults: AppSettings): AppSettings {
  let migrated = { ...defaults };

  // Preserve all known fields regardless of version, with type matching
  for (const key of Object.keys(defaults) as Array<keyof AppSettings>) {
    const parsedVal = parsed[key];
    if (parsedVal !== undefined && parsedVal !== null) {
      const defaultVal = defaults[key];
      if (key === 'imageRoughOptions' || key === 'badgeRoughOptions') {
        const { roughness: _roughness, fillWeight: _fillWeight, ...imageOptions } = normalizeRoughSettings(
          parsedVal,
          { ...getPresetRoughSettings(), ...(key === 'badgeRoughOptions' ? defaults.badgeRoughOptions : defaults.imageRoughOptions) },
        );
        if (key === 'badgeRoughOptions') migrated.badgeRoughOptions = imageOptions;
        else migrated.imageRoughOptions = imageOptions;
        continue;
      }
      if (NUMERIC_ARRAY_KEYS.has(key) && Array.isArray(parsedVal)) {
        if ((parsedVal as unknown[]).every(v => typeof v === 'number')) {
          (migrated as any)[key] = [...parsedVal];
        }
        continue;
      }
      if (typeof parsedVal === typeof defaultVal || (Array.isArray(defaultVal) && Array.isArray(parsedVal))) {
        // Field-specific validation for critical complex types
        if (key === 'triggerRules' && Array.isArray(parsedVal)) {
          migrated.triggerRules = (parsedVal as any[]).filter(
            (r: any) => r && typeof r.type === 'string' && typeof r.pattern === 'string' && typeof r.effect === 'string'
          );
          continue;
        }
        (migrated as any)[key] = parsedVal;
      }
    }
  }

  // A pre-slider profile had one global fillWeight. Copy that value once into
  // the new independent image controls, preserving its existing appearance.
  const formerFill = typeof parsed.fillWeight === 'number' && Number.isFinite(parsed.fillWeight)
    ? parsed.fillWeight : defaults.fillWeight;
  if (typeof parsed.emoteFillWeight !== 'number') migrated.emoteFillWeight = formerFill;
  if (typeof parsed.badgeFillWeight !== 'number') migrated.badgeFillWeight = formerFill;

  // Previous versions derived badge roughness from the message box and reused
  // emote hatching. Preserve old appearances rather than imposing new defaults.
  if (parsed.badgeRoughness === undefined || parsed.badgeRoughOptions === undefined) {
    const former = mergeLegacyBadgeSettings(migrated.roughness, migrated.imageRoughOptions);
    if (parsed.badgeRoughness === undefined) migrated.badgeRoughness = former.roughness;
    if (parsed.badgeRoughOptions === undefined) migrated.badgeRoughOptions = former.roughOptions;
  }
  if (parsed.emoteRoughness === undefined) migrated.emoteRoughness = 2.7;
  if (typeof parsed.messageSeedOffset !== 'number' || !Number.isInteger(parsed.messageSeedOffset)
      || parsed.messageSeedOffset < 0 || parsed.messageSeedOffset > 9999)
    migrated.messageSeedOffset = 0;

  // Legacy v1 -> v2 migration: theme -> themeColor
  if (parsed.theme && !parsed.themeColor) {
    const migratedColor = LEGACY_THEME_COLOR_MAP[parsed.theme];
    if (migratedColor) {
      migrated.themeColor = migratedColor;
    }
  }

  migrated.emoteFrameThreshold=normalizeEmoteFrameThreshold(migrated.emoteFrameThreshold);
  migrated.localStickers = normalizeLocalStickers(parsed.localStickers);
  migrated.printMaterial = normalizePrintMaterial(parsed.printMaterial);
  migrated.printMaterialPalette = typeof parsed.printMaterialPalette === "boolean" ? parsed.printMaterialPalette : true;
  migrated.premiumStyle = validatePremiumStyle(parsed.premiumStyle);
  migrated.messageFont = normalizeChatFont(migrated.messageFont);
  migrated.entryAnimation = normalizeAnimationPreset(parsed.entryAnimation, defaults.entryAnimation);
  migrated.exitAnimation = normalizeExitAnimation(parsed.exitAnimation, defaults.exitAnimation);
  return migrated;
}

/**
 * Save settings to localStorage with current version marker
 */
export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, version: CURRENT_VERSION }));
  } catch (error) {
    console.error('Failed to save settings:', error);
  }
}
