import { useEffect, useRef } from 'react';
import { debounce } from '../utils/debounce';
import { AppSettings } from '../types';
import { loadSettings, saveSettings } from '../utils/settingsStorage';

export { LEGACY_THEME_COLOR_MAP } from '../utils/settingsStorage';

const loadInitialSettings = loadSettings;

export const useSettingsPersistence = (settings: AppSettings, enabled = true) => {
  const latestSettingsRef = useRef(settings);
  useEffect(() => { latestSettingsRef.current = settings; }, [settings]);

  const debouncedSave = useRef<ReturnType<typeof debounce>>(null!);

  // Initialize debounced save once on mount
  useEffect(() => {
    if (!enabled) return;
    debouncedSave.current = debounce(() => { saveSettings(latestSettingsRef.current); }, 500);
    return () => { debouncedSave.current.cancel(); };
  }, [enabled]);

  useEffect(() => {
    if (enabled) debouncedSave.current();
  }, [settings, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const flush = () => { debouncedSave.current.flush(); };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flush();
    };
  }, [enabled]);
};
