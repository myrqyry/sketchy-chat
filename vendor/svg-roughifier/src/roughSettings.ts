import type { Options as RoughOptions } from 'roughjs/bin/core';
import { SVG_ROUGH_PRESETS, type SvgRoughPreset } from './roughSvg.ts';

/** Every key of the 2026 Uwarp Noto preset, including values not shown in its settings popover. */
export type RoughSettingKey =
  | 'roughness' | 'bowing' | 'seed' | 'fillStyle' | 'fillWeight'
  | 'hachureAngle' | 'hachureGap' | 'curveStepCount' | 'curveFitting'
  | 'disableMultiStroke' | 'disableMultiStrokeFill' | 'simplification'
  | 'dashOffset' | 'dashGap' | 'zigzagOffset' | 'preserveVertices';

export type RoughSettings = Required<Pick<RoughOptions, RoughSettingKey>>;
export type ImageRoughSettings = Omit<RoughSettings, 'roughness' | 'fillWeight'>;

export const ROUGH_FILL_STYLES = [
  'hachure', 'solid', 'zigzag-line', 'cross-hatch', 'dots', 'zigzag', 'dashed',
] as const;

interface CommonField {
  key: RoughSettingKey;
  label: string;
  group: 'original' | 'advanced';
  description: string;
}

export type RoughSettingField =
  | (CommonField & { kind: 'number'; min: number; max: number; step: number })
  | (CommonField & { kind: 'boolean' })
  | (CommonField & { kind: 'select'; values: readonly string[] });

/** 'original' is what Uwarp exposed; 'advanced' was embedded only in its preset values. */
export const ROUGH_SETTING_FIELDS: readonly RoughSettingField[] = [
  { key: 'roughness', label: 'Roughness', group: 'original', kind: 'number', min: 0, max: 10, step: .5, description: 'Amount of deliberate irregularity in strokes' },
  { key: 'bowing', label: 'Bowing', group: 'original', kind: 'number', min: 0, max: 10, step: .5, description: 'How much line segments bend' },
  { key: 'fillWeight', label: 'Fill weight', group: 'original', kind: 'number', min: 0, max: 10, step: .5, description: 'Weight of the sketchy fill marks' },
  { key: 'hachureGap', label: 'Hachure gap', group: 'original', kind: 'number', min: 0, max: 10, step: .5, description: 'Distance between fill lines' },
  { key: 'simplification', label: 'Simplification', group: 'original', kind: 'number', min: 0, max: 1, step: .01, description: 'Simplify complex SVG path geometry' },
  { key: 'fillStyle', label: 'Fill style', group: 'original', kind: 'select', values: ROUGH_FILL_STYLES, description: 'Hachure, dots, zigzags and other pencil patterns' },
  { key: 'hachureAngle', label: 'Hachure angle', group: 'original', kind: 'number', min: -100, max: 360, step: 1, description: 'Angle of hachure marks, in degrees' },
  { key: 'disableMultiStroke', label: 'Disable multistroke outlines', group: 'original', kind: 'boolean', description: 'Use one rough line per outline instead of two' },
  { key: 'disableMultiStrokeFill', label: 'Disable multistroke fill', group: 'original', kind: 'boolean', description: 'Use one rough line per fill mark' },
  { key: 'preserveVertices', label: 'Preserve vertices', group: 'original', kind: 'boolean', description: 'Keep original corners from the SVG path' },

  { key: 'seed', label: 'Seed (0 = random)', group: 'advanced', kind: 'number', min: 0, max: 999999, step: 1, description: 'Use a fixed integer for repeatable strokes; zero preserves Uwarp randomness' },
  { key: 'curveStepCount', label: 'Curve steps', group: 'advanced', kind: 'number', min: 1, max: 40, step: .5, description: 'How many segments approximate curves' },
  { key: 'curveFitting', label: 'Curve fitting', group: 'advanced', kind: 'number', min: 0, max: 1, step: .01, description: 'Curve fitting smoothness' },
  { key: 'dashOffset', label: 'Dash offset', group: 'advanced', kind: 'number', min: 0, max: 20, step: .5, description: 'Length of dashes for dashed strokes' },
  { key: 'dashGap', label: 'Dash gap', group: 'advanced', kind: 'number', min: 0, max: 20, step: .5, description: 'Distance between dashes' },
  { key: 'zigzagOffset', label: 'Zigzag offset', group: 'advanced', kind: 'number', min: 0, max: 20, step: .5, description: 'Zigzag excursion from the path' },
];

/** The exact recovered values, without converting Uwarp's seed=0 to 42. */
export function getPresetRoughSettings(preset: SvgRoughPreset = 'noto'): RoughSettings {
  return { ...SVG_ROUGH_PRESETS[preset] } as RoughSettings;
}

export function normalizeRoughSettings(
  raw: unknown,
  defaults: RoughSettings = getPresetRoughSettings(),
): RoughSettings {
  const values = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : {};
  const output = { ...defaults } as Record<string, unknown>;
  for (const field of ROUGH_SETTING_FIELDS) {
    const value = values[field.key];
    if (field.kind === 'number') {
      if (typeof value === 'number' && Number.isFinite(value) && value >= field.min && value <= field.max)
        output[field.key] = value;
    } else if (field.kind === 'boolean') {
      if (typeof value === 'boolean') output[field.key] = value;
    } else if (typeof value === 'string' && field.values.includes(value)) {
      output[field.key] = value;
    }
  }
  return output as RoughSettings;
}

export function getDefaultImageRoughSettings(): ImageRoughSettings {
  const { roughness: _roughness, fillWeight: _fillWeight, ...rest } = getPresetRoughSettings('noto');
  return { ...rest, seed: 42 };
}
