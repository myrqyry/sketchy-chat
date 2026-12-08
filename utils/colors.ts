/**
 * Color Utilities for Sketchy Chat
 * Material Design 3-inspired seed color theming system.
 * Creates complete color palettes from a single seed color.
 */

export interface ThemeColors {
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  accentColor?: string;
  shadowColor?: string;
  surfaceColor?: string;
  primaryContainer?: string;
  secondaryContainer?: string;
  tertiaryContainer?: string;
  inverseSurface?: string;
  inversePrimary?: string;
}

interface ThemeColorOptions {
  useUserColorBoxes?: boolean;
  userAccentColor?: string;
  username?: string;
  isDarkMode?: boolean;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const DEFAULT_THEME_COLOR = '#6750a4';

const hexToRgb = (hex: string): RgbColor => {
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  const fullHex = hex.replace(shorthandRegex, (_m, r, g, b) => r + r + g + g + b + b);
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : hexToRgb(DEFAULT_THEME_COLOR);
};

export const rgbToHex = (r: number, g: number, b: number): string => {
  return '#' + [r, g, b].map((channel) => {
    const hex = Math.round(Math.max(0, Math.min(255, channel))).toString(16);
    return hex.length === 1 ? `0${hex}` : hex;
  }).join('');
};

export const normalizeHexColor = (value: string, fallback = DEFAULT_THEME_COLOR): string => {
  const trimmed = value.trim();
  const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#([a-f\d]{6})$/i.test(prefixed) ? prefixed.toLowerCase() : fallback;
};

const blendColors = (color1: string, color2: string, ratio: number): string => {
  const rgb1 = hexToRgb(normalizeHexColor(color1));
  const rgb2 = hexToRgb(normalizeHexColor(color2));

  return rgbToHex(
    rgb1.r * (1 - ratio) + rgb2.r * ratio,
    rgb1.g * (1 - ratio) + rgb2.g * ratio,
    rgb1.b * (1 - ratio) + rgb2.b * ratio,
  );
};

export const adjustBrightness = (hex: string, percent: number): string => {
  const target = percent >= 0 ? '#ffffff' : '#000000';
  return blendColors(normalizeHexColor(hex), target, Math.min(1, Math.abs(percent) / 100));
};

export const getContrastColor = (hex: string): string => {
  return isDarkColor(hex) ? '#f8f5ff' : '#1d1b20';
};

export const isDarkColor = (hex: string): boolean => {
  const rgb = hexToRgb(normalizeHexColor(hex));
  const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return brightness < 128;
};

export const hslToHex = (h: number, s: number, l: number): string => {
  const saturation = s / 100;
  const lightness = l / 100;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = lightness - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  return rgbToHex(
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  );
};

// Stable, case-insensitive hue for viewers whose provider didn't supply a
// usable color. Never rely on the platform's default near-white/grey tint.
const stringToColor = (str: string): string => {
  let hash = 2166136261;
  for (const character of str.trim().toLowerCase()) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return hslToHex(hash % 360, 72, 48);
};

const rgba = (hex: string, alpha: number): string => {
  const rgb = hexToRgb(normalizeHexColor(hex));
  return `rgba(${String(rgb.r)}, ${String(rgb.g)}, ${String(rgb.b)}, ${String(alpha)})`;
};

const parseColorToRgb = (color: string): RgbColor | null => {
  const normalized = color.trim();

  if (normalized.startsWith('#')) {
    return hexToRgb(normalizeHexColor(normalized));
  }

  const rgbaMatch = normalized.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/i);
  if (rgbaMatch) {
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
    };
  }

  return null;
};

const getReadableTextColor = (hex: string): string => {
  const rgb = parseColorToRgb(hex);
  if (!rgb) return '#1d1b20';

  const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return brightness < 128 ? '#f8f5ff' : '#1d1b20';
};

const generateMaterialPalette = (seedHex: string, isDarkMode = false): Record<string, string> => {
  const seedRgb = hexToRgb(seedHex);
  const hsl = rgbToHsl(seedRgb.r, seedRgb.g, seedRgb.b);
  const hue = hsl.h;
  const saturation = Math.max(55, hsl.s * 100);

  // Material 3 color system - generate palette from seed hue
  const primary = hslToHex(hue, saturation, isDarkMode ? 66 : 52);
  const onPrimary = hslToHex(hue, saturation, isDarkMode ? 18 : 98);
  const primaryContainer = hslToHex(hue, Math.max(40, saturation * 0.72), isDarkMode ? 28 : 86);
  const onPrimaryContainer = hslToHex(hue, saturation, isDarkMode ? 94 : 12);

  // Secondary color (complementary hue)
  const secondaryHue = (hue + 60) % 360;
  const secondary = hslToHex(secondaryHue, Math.max(35, saturation * 0.82), isDarkMode ? 64 : 46);
  const onSecondary = hslToHex(secondaryHue, Math.max(30, saturation * 0.75), isDarkMode ? 18 : 98);
  const secondaryContainer = hslToHex(secondaryHue, Math.max(30, saturation * 0.6), isDarkMode ? 24 : 84);
  const onSecondaryContainer = hslToHex(secondaryHue, saturation, isDarkMode ? 94 : 14);

  // Tertiary color (triadic hue)
  const tertiaryHue = (hue + 120) % 360;
  const tertiary = hslToHex(tertiaryHue, Math.max(30, saturation * 0.74), isDarkMode ? 62 : 42);
  const onTertiary = hslToHex(tertiaryHue, Math.max(25, saturation * 0.7), isDarkMode ? 18 : 98);
  const tertiaryContainer = hslToHex(tertiaryHue, Math.max(25, saturation * 0.56), isDarkMode ? 22 : 82);
  const onTertiaryContainer = hslToHex(tertiaryHue, saturation, isDarkMode ? 94 : 16);

  // Surface colors
  const surface = isDarkMode
    ? blendColors(primary, '#ffffff', 0.18)
    : blendColors(primary, '#000000', 0.16);
  const surfaceVariant = isDarkMode
    ? blendColors(primary, '#ffffff', 0.28)
    : blendColors(primary, '#000000', 0.24);
  const onSurface = getReadableTextColor(surface);
  const onSurfaceVariant = getReadableTextColor(surfaceVariant);

  // Background colors
  const background = isDarkMode
    ? blendColors(primary, '#ffffff', 0.1)
    : blendColors(primary, '#000000', 0.1);
  const onBackground = getReadableTextColor(background);

  // Error color
  const error = '#ff4444';
  const onError = '#ffffff';
  const errorContainer = '#ffdada';
  const onErrorContainer = '#410002';

  // Outline and inverse
  const outline = isDarkMode
    ? blendColors(primary, '#ffffff', 0.34)
    : blendColors(primary, '#000000', 0.26);
  const outlineVariant = isDarkMode
    ? blendColors(primary, '#ffffff', 0.5)
    : blendColors(primary, '#000000', 0.36);
  const inverseSurface = isDarkMode ? '#322f35' : '#f3eff4';
  const inversePrimary = isDarkMode ? primaryContainer : primary;

  return {
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondary,
    onSecondary,
    secondaryContainer,
    onSecondaryContainer,
    tertiary,
    onTertiary,
    tertiaryContainer,
    onTertiaryContainer,
    surface,
    surfaceVariant,
    onSurface,
    onSurfaceVariant,
    background,
    onBackground,
    error,
    onError,
    errorContainer,
    onErrorContainer,
    outline,
    outlineVariant,
    inverseSurface,
    inversePrimary,
  };
};

const rgbToHsl = (r: number, g: number, b: number): { h: number; s: number; l: number } => {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }

  return { h, s, l };
};

export const getThemeColors = (
  seedColor: string,
  options: ThemeColorOptions = {},
): ThemeColors => {
  const normalizedSeed = normalizeHexColor(seedColor);
  const isDarkMode = isDarkColor(normalizedSeed);
  
  const seedRgb = hexToRgb(normalizedSeed);
  const seedHsl = rgbToHsl(seedRgb.r, seedRgb.g, seedRgb.b);
  const hue = seedHsl.h;
  
  // Material Design 3 - proper tonals from seed
  // Primary: seed color at proper luminance (40 in light, 80 in dark is baseline)
  const primary = hslToHex(hue, 90, isDarkMode ? 75 : 42);
  const onPrimary = isDarkMode ? '#381e72' : '#ffffff';
  const primaryContainer = hslToHex(hue, 85, isDarkMode ? 38 : 88);
  const onPrimaryContainer = isDarkMode ? '#e8def8' : '#22005d';
  
  // Secondary: complementary
  const secondaryHue = (hue + 180) % 360;
  const secondary = hslToHex(secondaryHue, 85, isDarkMode ? 70 : 38);
  const onSecondary = isDarkMode ? '#332d41' : '#ffffff';
  const secondaryContainer = hslToHex(secondaryHue, 80, isDarkMode ? 32 : 85);
  const onSecondaryContainer = isDarkMode ? '#e8def8' : '#1d1928';
  
  // Tertiary: split complementary
  const tertiaryHue = (hue + 120) % 360;
  const tertiary = hslToHex(tertiaryHue, 80, isDarkMode ? 65 : 35);
  const onTertiary = isDarkMode ? '#402e27' : '#ffffff';
  const tertiaryContainer = hslToHex(tertiaryHue, 75, isDarkMode ? 30 : 83);
  const onTertiaryContainer = isDarkMode ? '#ffdbcf' : '#2b1600';
  
  // Error
  const error = '#ba1a1a';
  const onError = '#ffffff';
  const errorContainer = '#ffdad6';
  const onErrorContainer = '#410002';
  
  // Surfaces - Material 3 adaptive tonal surfaces (higher chroma for dark overlays)
  // Real M3 keeps visible seed color in dark containers instead of crushing to grey
  const surface = hslToHex(hue, 28, isDarkMode ? 12 : 98);
  const onSurface = hslToHex(hue, 50, isDarkMode ? 94 : 21);
  const surfaceContainer = hslToHex(hue, 24, isDarkMode ? 18 : 96);
  const surfaceContainerHigh = hslToHex(hue, 20, isDarkMode ? 24 : 94);
  const onSurfaceVariant = hslToHex(hue, 30, isDarkMode ? 84 : 44);
  
  // Outline - keep color in strokes for sketchy aesthetic
  const outline = hslToHex(hue, 38, isDarkMode ? 52 : 61);
  const outlineVariant = hslToHex(hue, 32, isDarkMode ? 36 : 69);
  
  // Inverse
  const inverseSurface = hslToHex(hue, 40, isDarkMode ? 90 : 20);
  const inverseOnSurface = hslToHex(hue, 45, isDarkMode ? 20 : 90);
  const inversePrimary = hslToHex(hue, 90, isDarkMode ? 75 : 42);
  
  const suppliedAccent = options.userAccentColor?.trim() ?? '';
  const suppliedUsername = options.username?.trim() ?? '';
  if (options.useUserColorBoxes === true && (suppliedAccent.length > 0 || suppliedUsername.length > 0)) {
    const provided = normalizeHexColor(suppliedAccent, normalizedSeed);
    const providedRgb = hexToRgb(provided);
    const providedHsl = rgbToHsl(providedRgb.r, providedRgb.g, providedRgb.b);
    // White/grey/default Twitch colors carry no meaningful user identity.
    const userColor = suppliedAccent.length === 0 || providedHsl.s < 0.16
      ? stringToColor(suppliedUsername.length > 0 ? suppliedUsername : 'viewer')
      : provided;
    const rgb = hexToRgb(userColor);
    const hue = rgbToHsl(rgb.r, rgb.g, rgb.b).h;

    // Saturated, softly colored paper instead of the former near-white (92%)
    // and almost-black (13%) extremes. Ink is deliberately darker than the
    // paper, so the bubble, handwriting, and Rough.js outline stay legible.
    const paper = hslToHex(hue, 64, 72);
    const container = hslToHex(hue, 60, 65);
    const ink = hslToHex(hue, 62, 23);
    const text = hslToHex(hue, 28, 12);

    return {
      backgroundColor: paper,
      surfaceColor: container,
      strokeColor: ink,
      textColor: text,
      accentColor: userColor,
      shadowColor: rgba(ink, 0.3),
      primaryContainer: container,
      secondaryContainer: container,
      tertiaryContainer: container,
      inverseSurface: userColor,
      inversePrimary: userColor,
    };
  }
  
  // Overlay contrast floor — M3 adaptive style:
  // When we must lift lightness for dark streams, we also protect minimum chroma
  // so boxes stay colored (like real Material dark tonal surfaces) instead of grey.
  const minBgL = 20;
  const bgRgb = hexToRgb(surface);
  const bgHsl = rgbToHsl(bgRgb.r, bgRgb.g, bgRgb.b);
  const bgLPercent = bgHsl.l * 100;
  const bgSPercent = bgHsl.s * 100;
  const finalS = bgLPercent < minBgL ? Math.max(32, bgSPercent) : bgSPercent;
  const finalBg = bgLPercent < minBgL ? hslToHex(bgHsl.h, finalS, minBgL) : surface;

  const strokeRgb = hexToRgb(outline);
  const strokeHsl = rgbToHsl(strokeRgb.r, strokeRgb.g, strokeRgb.b);
  const strokeLPercent = strokeHsl.l * 100;
  const strokeSPercent = strokeHsl.s * 100;
  const minStrokeL = Math.max(38, bgLPercent + 18);
  const finalStrokeS = strokeLPercent < minStrokeL ? Math.max(35, strokeSPercent) : strokeSPercent;
  const finalStroke = strokeLPercent < minStrokeL 
    ? hslToHex(strokeHsl.h, finalStrokeS, minStrokeL) 
    : outline;

  return {
    backgroundColor: finalBg,
    surfaceColor: surfaceContainer,
    strokeColor: finalStroke,
    textColor: onSurface,
    accentColor: primary,
    shadowColor: rgba(primary, 0.3),
    primaryContainer,
    secondaryContainer,
    tertiaryContainer,
    inverseSurface,
    inversePrimary,
  };
};
