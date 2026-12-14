import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { loadSettings, saveSettings } from './settingsStorage';
import type { PremiumStyle } from '../types';

describe('premium settings persistence', () => {
  afterEach(() => { localStorage.clear(); });
  it('restores a valid saved premium effect', () => {
    const premiumStyle: PremiumStyle = { borderMorph: { shapes: ['rounded', 'ellipse'], interval: 2 } };
    saveSettings({ ...DEFAULT_SETTINGS, premiumStyle });
    expect(loadSettings(DEFAULT_SETTINGS).premiumStyle).toEqual(premiumStyle);
  });
  it('rejects unsafe saved effect values', () => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({ premiumStyle: { glow: { color: 'url(https://example.test/paint)', intensity: 1000, pulse: true, pulseSpeed: .001 } } }));
    expect(loadSettings(DEFAULT_SETTINGS).premiumStyle).toBeUndefined();
  });
});
