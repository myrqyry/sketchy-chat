import type { AppSettings } from '../types';
import { ANNOTATION_EFFECT_OPTIONS } from '../types';
import { ANIMATION_PRESETS, CHAT_MODES, DEFAULT_SETTINGS, DOODLE_STYLES, EXIT_ANIMATIONS, FILL_STYLES, MESSAGE_SHAPES, SKETCH_PRESET_OPTIONS, STROKE_DASH_PRESETS_UI, DIMENSION_PRESETS_UI } from '../components/SettingsPanel/constants';
import { CHAT_FONTS } from '../constants/chatFonts';
import { ROUGH_SETTING_FIELDS } from '../vendor/svg-roughifier/src/roughSettings';
import { normalizeYouTubeVideoId, sourceTarget } from './chatSource';
import { PRINT_MATERIALS } from './printMaterials';

const MAX_STYLE_LENGTH = 8192;
export type PortableStyle = Omit<AppSettings, 'platform' | 'chatProvider' | 'channel' | 'youtubeVideoId' | 'localStickers' | 'triggerRules' | 'premiumStyle'>;
type Validator = (value: unknown) => boolean;
const number = (min: number, max: number): Validator =>
  value => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const integer = (min: number, max: number): Validator =>
  value => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const oneOf = (values: readonly string[]): Validator =>
  value => typeof value === 'string' && values.includes(value);
const bool: Validator = value => typeof value === 'boolean';
const ids = (options: readonly { id: string }[]) => oneOf(options.map(option => option.id));
const numericArray: Validator = value => Array.isArray(value) && value.length <= 64 && value.every(number(0, 1000));
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const imageOptions: Validator = value => {
  if (!record(value)) return false;
  return ROUGH_SETTING_FIELDS.every(field => {
    if (field.key === 'roughness' || field.key === 'fillWeight') return true;
    const entry = value[field.key];
    if (field.kind === 'number') return number(field.min, field.max)(entry);
    if (field.kind === 'boolean') return bool(entry);
    return oneOf(field.values)(entry);
  }) && Object.keys(value).length === Object.keys(DEFAULT_SETTINGS.imageRoughOptions).length;
};

// V1 is an explicit allowlist; adding a setting requires a deliberate sharing decision.
const schema: Record<keyof PortableStyle, Validator> = {
  printMaterial: oneOf(PRINT_MATERIALS.map(item => item.value)),
  printMaterialPalette: bool,
  maxMessages: integer(1, 100), hideAfter: integer(0, 2147483647),
  messageSpacing: integer(0, 48), opacity: number(.1, 1), exitEdgeFade: number(0, 40),
  roughness: number(0, 5), bowing: number(0, 5), messageSeedOffset: integer(0, 9999),
  fillStyle: ids(FILL_STYLES), hachureAngle: number(-180, 180), hachureGap: number(1, 25),
  strokeWidth: number(.5, 8), sketchPreset: oneOf([...SKETCH_PRESET_OPTIONS.map(item => item.id), 'custom']),
  disableMultiStroke: bool, disableMultiStrokeFill: bool, preserveVertices: bool,
  fillWeight: number(.1, 10), fillShapeRoughnessGain: number(0, 5),
  emoteStrokeWidth: number(0, 10), badgeStrokeWidth: number(0, 10),
  strokeLineDashOffset: number(0, 50), strokeDashPreset: ids(STROKE_DASH_PRESETS_UI),
  customStrokeDash: numericArray, curveStepCount: number(3, 20), curveFitting: number(.5, 1),
  fillLineDash: numericArray, fillLineDashOffset: number(0, 50), simplification: number(0, 1),
  dashOffset: number(-1, 25), dashGap: number(-1, 25), zigzagOffset: number(-1, 25),
  animateScribble: bool, entryAnimation: ids(ANIMATION_PRESETS), exitAnimation: ids(EXIT_ANIMATIONS),
  deleteAnimation: oneOf(['mix', 'scribble', 'crumple', 'none']), boilIntensity: number(0, 10),
  animationSpeed: number(.2, 3), variationIntensity: number(0, 10),
  themeColor: value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value),
  alertDoodle: ids(DOODLE_STYLES), chatMode: ids(CHAT_MODES),
  doodleEnabled: bool, doodleDensity: number(1, 8), messageTailEnabled: bool,
  shadowEnabled: bool, shadowIntensity: number(1, 20), messageShape: ids(MESSAGE_SHAPES),
  userColorMessageBoxes: bool, sevenTVPaintsEnabled: bool, sketchyEmotes: bool, sketchyBadges: bool,
  linkImageRoughSettings: bool, optimizeLongEmotes: bool, emoteFrameThreshold: integer(16, 240),
  emoteRoughness: number(.2, 5), badgeRoughness: number(.2, 5),
  emoteFillWeight: number(0, 10), badgeFillWeight: number(0, 10),
  imageVectorStyle: oneOf(['classic', 'noto']), imageRoughOptions: imageOptions, badgeRoughOptions: imageOptions,
  autoHighlightKeywords: bool, autoHighlightUsers: bool, autoHighlightNumbers: bool, autoHighlightEmotes: bool,
  annotationStyle: ids(ANNOTATION_EFFECT_OPTIONS), dimensionPreset: ids(DIMENSION_PRESETS_UI),
  customMessageWidth: number(100, 1200), emoteSizeMultiplier: number(.5, 3), badgeSizeMultiplier: number(.5, 3),
  textSizeMultiplier: number(.5, 3), enableTextWrapping: bool, maxMessageLines: integer(0, 10),
  messageFont: oneOf([...CHAT_FONTS.map(font => font.id), 'random']),
  boilFrequency: number(.5, 6), annotationStagger: number(0, 10000), forceHighDensity: bool,
};
const keys = Object.keys(schema) as (keyof PortableStyle)[];

export function validatePortableStyle(value: unknown, legacy = false): PortableStyle | undefined {
  if (legacy && record(value) && !Object.hasOwn(value, "printMaterial") && !Object.hasOwn(value, "printMaterialPalette")) value = { ...value, printMaterial: "sketch", printMaterialPalette: true };
  if (!record(value) || Object.keys(value).length !== keys.length) return undefined;
  if (!keys.every(key => Object.hasOwn(value, key) && schema[key](value[key]))) return undefined;
  return value as unknown as PortableStyle;
}

export function getPortableStyle(settings: AppSettings): PortableStyle {
  const style = validatePortableStyle(Object.fromEntries(keys.map(key => [key, settings[key]])));
  if (!style) throw new Error('Some visual settings are outside supported limits.');
  return style;
}

export function encodePortableStyle(settings: AppSettings): string {
  const style = getPortableStyle(settings);
  const encoded = btoa(JSON.stringify({ v: 2, style })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (encoded.length > MAX_STYLE_LENGTH) throw new Error('The visual settings exceed the link size limit.');
  return encoded;
}

export function decodePortableStyle(encoded: string): PortableStyle | undefined {
  if (!encoded || encoded.length > MAX_STYLE_LENGTH || !/^[A-Za-z0-9_-]+$/.test(encoded)) return undefined;
  try {
    const data: unknown = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')));
    if (!record(data) || (data.v !== 1 && data.v !== 2)) return undefined;
    return validatePortableStyle(data.style, data.v === 1);
  } catch {
    return undefined;
  }
}

export function buildObsUrl(base: string, settings: AppSettings): URL {
  const url = new URL(base);
  url.username = '';
  url.password = '';
  url.search = '';
  url.searchParams.set('platform', settings.platform);
  url.searchParams.set('chatProvider', settings.chatProvider ?? 'auto');
  if (settings.platform === 'youtube') url.searchParams.set('video', normalizeYouTubeVideoId(settings.youtubeVideoId));
  else url.searchParams.set('channel', settings.platform==='tiktok'?sourceTarget('tiktok',settings.channel,''):settings.channel);
  url.hash = 'style=' + encodePortableStyle(settings);
  return url;
}
