import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { decodePortableStyle, encodePortableStyle } from './portableStyle';
import { decodePortablePreset, encodePortablePreset } from './portablePreset';
import { normalizePrintMaterial, PRINT_MATERIALS, createMaterialLayer, resolveMaterialColors } from './printMaterials';

describe('print materials', () => {
  it('keeps old style links and preset files on the original sketch material', () => {
    const encoded = encodePortableStyle(DEFAULT_SETTINGS);
    const old = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/'))) as { v: number; style: Record<string, unknown> };
    old.v = 1;
    delete old.style.printMaterial;
    delete old.style.printMaterialPalette;
    expect(decodePortableStyle(btoa(JSON.stringify(old)))?.printMaterial).toBe('sketch');
    const json = JSON.parse(encodePortablePreset(DEFAULT_SETTINGS)) as { version: number; style: Record<string, unknown> };
    json.version = 1;
    delete json.style.printMaterial;
    delete json.style.printMaterialPalette;
    expect(decodePortablePreset(JSON.stringify(json), DEFAULT_SETTINGS).printMaterial).toBe('sketch');
  });
  it('round trips every material and rejects unsupported material values', () => {
    for (const {value} of PRINT_MATERIALS) {
      const settings = {...DEFAULT_SETTINGS, printMaterial: value};
      expect(decodePortableStyle(encodePortableStyle(settings))?.printMaterial).toBe(value);
      expect(decodePortablePreset(encodePortablePreset(settings), DEFAULT_SETTINGS)).toEqual(settings);
    }
    expect(normalizePrintMaterial('arbitrary')).toBe('sketch');
    expect(() => decodePortablePreset(encodePortablePreset(DEFAULT_SETTINGS).replace('"printMaterial": "sketch"', '"printMaterial": "arbitrary"'), DEFAULT_SETTINGS)).toThrow();
  });
  it('uses optional material palettes without overriding author-selected user or provider paint', () => {
    const base = {backgroundColor:'#441144', strokeColor:'#ddccee', textColor:'#ffffff'};
    expect(resolveMaterialColors(base, 'cyanotype', true, false).backgroundColor).toBe('#153d77');
    expect(resolveMaterialColors(base, 'cyanotype', false, false)).toBe(base);
    expect(resolveMaterialColors(base, 'cyanotype', true, true)).toBe(base);
    expect(resolveMaterialColors(base, 'sketch', true, false)).toBe(base);
  });
  it('renders distinct, bounded SVG treatments against the same silhouette, no filter or remote asset', () => {
    const path = 'M0 0 L100 0 L100 60 L0 60 Z';
    const output = PRINT_MATERIALS.filter(p => p.value !== 'sketch').map(({value}) => {
      const layer = createMaterialLayer(value, path, 'test-' + value, '#331144', '#ddbbaa', 42);
      expect(layer).not.toBeNull();
      expect(layer?.querySelector('[data-material-surface]')?.getAttribute('d')).toBe(path);
      expect(layer?.querySelector('filter,image')).toBeNull();
      expect(layer?.querySelectorAll('*').length).toBeLessThan(100);
      return layer?.innerHTML.replaceAll('test-' + value, 'test');
    });
    expect(new Set(output).size).toBe(output.length);
    expect(createMaterialLayer('sketch', path, 'test', '#331144', '#ddbbaa', 42)).toBeNull();
  });
});
