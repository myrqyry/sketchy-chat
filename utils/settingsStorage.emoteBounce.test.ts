import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { loadSettings, saveSettings } from './settingsStorage';

describe('retired emote-only bounce setting', () => {
  beforeEach(() => { localStorage.clear(); });

  it('drops the obsolete true flag when loading old settings without resetting unrelated preferences', () => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({
      ...DEFAULT_SETTINGS,
      channel: 'xqc',
      messageShape: 'cloud',
      emoteOnlyBounce: true,
      version: 2,
    }));
    const loaded = loadSettings(DEFAULT_SETTINGS);
    expect('emoteOnlyBounce' in loaded).toBe(false);
    expect(loaded.channel).toBe('xqc');
    expect(loaded.messageShape).toBe('cloud');
    saveSettings(loaded);
    const saved = JSON.parse(localStorage.getItem('scribble-settings-v2') ?? '{}');
    expect('emoteOnlyBounce' in saved).toBe(false);
    expect(saved.channel).toBe('xqc');
  });

  it.each(['Patrick Hand', 'Cabin Sketch'])('replaces obsolete saved font %s without resetting other preferences', (obsoleteFont) => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({
      version: 2, messageFont: obsoleteFont, channel:'abc', messageSpacing:7,
    }));
    const loaded = loadSettings(DEFAULT_SETTINGS);
    expect(loaded.messageFont).toBe('Mansalva');
    expect(loaded.channel).toBe('abc');
    expect(loaded.messageSpacing).toBe(7);
  });

  it('persists whole-pixel message spacing and backfills older saves', () => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({channel:'abc',version:2}));
    expect(loadSettings(DEFAULT_SETTINGS).messageSpacing).toBe(16);
    const saved={...DEFAULT_SETTINGS,messageSpacing:7};
    saveSettings(saved);
    expect(loadSettings(DEFAULT_SETTINGS).messageSpacing).toBe(7);
  });

  it('backfills and persists exit edge fade without disturbing older saves', () => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({channel:'abc',version:2}));
    expect(loadSettings(DEFAULT_SETTINGS).exitEdgeFade).toBe(0);
    const saved={...DEFAULT_SETTINGS,exitEdgeFade:23};
    saveSettings(saved);
    expect(loadSettings(DEFAULT_SETTINGS).exitEdgeFade).toBe(23);
  });

  it('fresh settings have no special emote-only bounce preference', () => {
    expect('emoteOnlyBounce' in DEFAULT_SETTINGS).toBe(false);
  });
});
