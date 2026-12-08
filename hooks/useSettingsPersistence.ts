import { useEffect, useRef } from 'react';
import { debounce } from '../utils/debounce';
import { AppSettings } from '../types';
import { loadSettings, saveSettings } from '../utils/settingsStorage';

export { LEGACY_THEME_COLOR_MAP } from '../utils/settingsStorage';

const loadInitialSettings = loadSettings;

export const useSettingsPersistence = (settings: AppSettings) => {
  const latestSettingsRef = useRef(settings);
  useEffect(() => { latestSettingsRef.current = settings; }, [settings]);

  const debouncedSave = useRef<ReturnType<typeof debounce>>(null!);

  // Initialize debounced save once on mount
  useEffect(() => {
    debouncedSave.current = debounce(() => { saveSettings(latestSettingsRef.current); }, 500);
    return () => { debouncedSave.current.cancel(); };
  }, []);

  useEffect(() => {
    debouncedSave.current();
  }, [settings]);

  useEffect(() => {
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
  }, []);
};
