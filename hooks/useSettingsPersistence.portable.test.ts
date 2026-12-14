import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { loadSettings, saveSettings } from '../utils/settingsStorage';
import { useSettingsPersistence } from './useSettingsPersistence';

describe('settings persistence with portable links', () => {
  afterEach(() => { vi.useRealTimers(); localStorage.clear(); });
  it('does not replace the saved editor appearance with a source-specific snapshot', () => {
    vi.useFakeTimers();
    saveSettings({ ...DEFAULT_SETTINGS, roughness: 4 });
    const hook = renderHook(() => { useSettingsPersistence({ ...DEFAULT_SETTINGS, roughness: 1 }, false); });
    act(() => { vi.advanceTimersByTime(1000); window.dispatchEvent(new Event('beforeunload')); });
    hook.unmount();
    expect(loadSettings(DEFAULT_SETTINGS).roughness).toBe(4);
  });
  it('still saves ordinary editor settings', () => {
    vi.useFakeTimers();
    const hook = renderHook(() => { useSettingsPersistence({ ...DEFAULT_SETTINGS, roughness: 1 }); });
    act(() => { vi.advanceTimersByTime(1000); });
    hook.unmount();
    expect(loadSettings(DEFAULT_SETTINGS).roughness).toBe(1);
  });
});
