import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { loadSettings, saveSettings } from './settingsStorage';
import { resolveBadgeInk, updateLinkedInk } from './imageInkLink';

describe('linked Rough artwork settings', () => {
  it('persists the link mode without mutating legacy independent badge values', () => {
    const settings = { ...DEFAULT_SETTINGS, linkImageRoughSettings: true,
      emoteRoughness: 3.3, badgeRoughness: 1.1 };
    saveSettings(settings);
    expect(loadSettings(DEFAULT_SETTINGS)).toMatchObject({linkImageRoughSettings:true,
      emoteRoughness:3.3,badgeRoughness:1.1});
    localStorage.clear();
    expect(loadSettings(DEFAULT_SETTINGS).linkImageRoughSettings).toBe(false);
  });

  it('uses the emote/Unicode emoji ink profile for badges only when linked, preserving badge shape policy', () => {
    const settings = { ...DEFAULT_SETTINGS,
      emoteRoughness: 3.2, badgeRoughness: 0.8,
      emoteFillWeight: 2.3, badgeFillWeight: 0.4,
      imageRoughOptions: {...DEFAULT_SETTINGS.imageRoughOptions, fillStyle:'dots' as const},
      badgeRoughOptions: {...DEFAULT_SETTINGS.badgeRoughOptions, fillStyle:'hachure' as const},
    };
    expect(resolveBadgeInk(settings)).toMatchObject({roughness:0.8, fillWeight:0.4, roughOptions:{fillStyle:'hachure'}});
    expect(resolveBadgeInk({...settings, linkImageRoughSettings:true})).toMatchObject({roughness:3.2, fillWeight:2.3, roughOptions:{fillStyle:'dots'}});
    expect(settings.badgeRoughness).toBe(0.8);
  });

  it('edits one shared profile when linked but does not destroy independent profiles on unlink', () => {
    const original = {...DEFAULT_SETTINGS, linkImageRoughSettings:true};
    const next = updateLinkedInk(original, {roughness:4.1, fillWeight:1.9, roughOptions:{...original.imageRoughOptions, hachureGap:7}});
    expect(next).toMatchObject({emoteRoughness:4.1, badgeRoughness:DEFAULT_SETTINGS.badgeRoughness, emoteFillWeight:1.9, badgeFillWeight:DEFAULT_SETTINGS.badgeFillWeight});
    expect(resolveBadgeInk(next)).toMatchObject({roughness:4.1, fillWeight:1.9, roughOptions:{hachureGap:7}});
    expect(resolveBadgeInk({...next, linkImageRoughSettings:false}).roughness).toBe(DEFAULT_SETTINGS.badgeRoughness);
  });
});
