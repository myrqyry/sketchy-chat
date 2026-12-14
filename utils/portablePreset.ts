import type { AppSettings, LocalSticker, PremiumStyle, TriggerRule } from '../types';
import { ANNOTATION_EFFECT_OPTIONS } from '../types';
import { ANIMATION_PRESETS, DOODLE_STYLES, MESSAGE_SHAPES } from '../components/SettingsPanel/constants';
import { getPortableStyle, validatePortableStyle, type PortableStyle } from './portableStyle';
import { MAX_STICKERS, normalizeLocalStickers } from './localStickers';

export const MAX_PRESET_BYTES = 2 * 1024 * 1024;
const FORMAT = 'sketchy-chat-preset';
type Validator = (value: unknown) => boolean;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isBoolean: Validator = value => typeof value === 'boolean';
const range = (min: number, max: number): Validator => value =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const string = (max: number): Validator => value =>
  typeof value === 'string' && value.length > 0 && value.length <= max;
const oneOf = (choices: readonly string[]): Validator => value =>
  typeof value === 'string' && choices.includes(value);
const array = (item: Validator, max: number, min = 0): Validator => value =>
  Array.isArray(value) && value.length >= min && value.length <= max && value.every(item);
const optional = (validator: Validator): Validator => value => value === undefined || validator(value);
// Accept the editor's hex and named colors. No external SVG paint servers or CSS URLs.
const color: Validator = value => typeof value === 'string' &&
  /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]{1,32})$/i.test(value);
const shape = (fields: Record<string, Validator>): Validator => value =>
  isRecord(value) && Object.keys(value).every(key => Object.hasOwn(fields, key)) &&
  Object.entries(fields).every(([key, validate]) => validate(Object.hasOwn(value, key) ? value[key] : undefined));

const triggerRule = shape({
  id: string(128), type: oneOf(['keyword', 'user', 'role', 'bits', 'emote']),
  pattern: string(512), effect: oneOf(ANNOTATION_EFFECT_OPTIONS.map(item => item.id)),
  intensity: optional(range(1, 10)), color: optional(color),
  brackets: optional(array(oneOf(['left', 'right', 'top', 'bottom']), 4)),
  rtl: optional(isBoolean), multiline: optional(isBoolean),
});
const premium = shape({
  borderMorph: optional(shape({
    shapes: array(oneOf(MESSAGE_SHAPES.map(item => item.id)), 6), interval: range(.5, 5),
  })),
  glow: optional(shape({ color, intensity: range(0, 1), pulse: isBoolean, pulseSpeed: range(.5, 4) })),
  fill: optional(shape({ type: oneOf(['gradient', 'cycle']), colors: array(color, 12, 2), speed: range(.5, 5) })),
  particles: optional(shape({
    shapes: array(oneOf(['sparkle', 'heart', 'star', 'flame', 'snowflake', 'note']), 6),
    density: range(1, 12), speed: range(.2, 3), color: optional(color),
  })),
  doodles: optional(shape({ style: oneOf(DOODLE_STYLES.map(item => item.id)), density: range(1, 10), animated: isBoolean })),
  entry: optional(shape({ preset: oneOf(ANIMATION_PRESETS.map(item => item.id)), duration: range(.1, 2) })),
});
export function validatePremiumStyle(value: unknown): PremiumStyle | undefined {
  return premium(value) ? value as PremiumStyle : undefined;
}

const stickers: Validator = value => {
  if (!array(shape({ code: string(26), url: string(96000) }), MAX_STICKERS)(value) || !Array.isArray(value)) return false;
  return normalizeLocalStickers(value).length === value.length;
};

interface PortablePreset {
  format: typeof FORMAT;
  version: 1 | 2;
  style: PortableStyle;
  localStickers: LocalSticker[];
  triggerRules: TriggerRule[];
  premiumStyle?: PremiumStyle;
}

const validatePreset = shape({
  format: value => value === FORMAT, version: value => value === 1 || value === 2,
  style: value => validatePortableStyle(value, true) !== undefined,
  localStickers: stickers, triggerRules: array(triggerRule, 128), premiumStyle: optional(value => validatePremiumStyle(value) !== undefined),
});

function withinLimit(text: string): boolean {
  return text.length <= MAX_PRESET_BYTES && new TextEncoder().encode(text).length <= MAX_PRESET_BYTES;
}

export function encodePortablePreset(settings: AppSettings): string {
  const data: PortablePreset = {
    format: FORMAT, version: 2, style: getPortableStyle(settings),
    localStickers: settings.localStickers ?? [], triggerRules: settings.triggerRules, premiumStyle: settings.premiumStyle,
  };
  if (!validatePreset(data)) throw new Error('Some stickers, trigger rules or premium settings are invalid or exceed the preset limits.');
  const text = JSON.stringify(data, null, 2);
  if (!withinLimit(text)) throw new Error('Preset exceeds the 2 MB limit.');
  return text;
}

/** Import is all-or-nothing: never partially replace the receiving appearance. */
export function decodePortablePreset(text: string, current: AppSettings): AppSettings {
  if (!withinLimit(text)) throw new Error('Preset exceeds the 2 MB limit.');
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('Preset is not valid JSON.'); }
  if (!validatePreset(parsed)) throw new Error('Invalid or unsupported Sketchy Chat preset.');
  const data = parsed as PortablePreset;
  const style = validatePortableStyle(data.style, data.version === 1);
  if (!style) throw new Error("Invalid preset style.");
  return {
    ...current, ...style, localStickers: data.localStickers,
    triggerRules: data.triggerRules, premiumStyle: data.premiumStyle,
  };
}
