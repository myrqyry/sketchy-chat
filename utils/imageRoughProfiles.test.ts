import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { getImageRoughPreset, mergeLegacyBadgeSettings } from './imageRoughProfiles';
import { loadSettings, saveSettings } from './settingsStorage';

describe('independent image rough profiles', () => {
  it('uses distinct compact badge and expressive emote defaults', () => {
    const emote = getImageRoughPreset('emote', 'noto');
    const badge = getImageRoughPreset('badge', 'fine');
    expect(emote.roughness).not.toBe(badge.roughness);
    expect(emote.roughOptions.hachureGap).toBeLessThan(badge.roughOptions.hachureGap);
    expect(badge.roughOptions.disableMultiStroke).toBe(true);
    expect(DEFAULT_SETTINGS.badgeRoughOptions).toEqual(badge.roughOptions);
    expect(DEFAULT_SETTINGS.badgeRoughness).toBe(badge.roughness);
  });
  it('keeps historical saved badge appearance when adding separate controls', () => {
    localStorage.clear();
    localStorage.setItem('scribble-settings-v2', JSON.stringify({
      ...DEFAULT_SETTINGS, badgeRoughness: undefined, badgeRoughOptions: undefined,
      roughness: 3.2, imageRoughOptions: { ...DEFAULT_SETTINGS.imageRoughOptions, hachureGap: 7 },
    }));
    const previous = loadSettings(DEFAULT_SETTINGS);
    expect(previous.badgeRoughness).toBeCloseTo(3.6);
    expect(previous.badgeRoughOptions.hachureGap).toBe(7);
    saveSettings({ ...previous, badgeRoughness: 1.2, badgeRoughOptions: { ...previous.badgeRoughOptions, hachureGap: 4 } });
    const current = loadSettings(DEFAULT_SETTINGS);
    expect(current.badgeRoughness).toBe(1.2);
    expect(current.badgeRoughOptions.hachureGap).toBe(4);
    localStorage.clear();
  });
  it('preserves badge and emote settings independently', () => {
    const first = getImageRoughPreset('emote','soft');
    const second = getImageRoughPreset('badge','fine');
    expect(first.roughOptions).not.toEqual(second.roughOptions);
    const legacy = mergeLegacyBadgeSettings(2, { ...first.roughOptions, hachureGap: 5 });
    expect(legacy.roughness).toBeCloseTo(2.4);
    expect(legacy.roughOptions.hachureGap).toBe(5);
  });
});
