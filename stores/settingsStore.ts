import { create } from 'zustand';
import { AppSettings } from '../types';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { loadSettings } from '../utils/settingsStorage';
import { parseUrlParameters, applyUrlOverrides } from '../utils/urlParameters';

// === Actions ===

interface SettingsActions {
  setSettings: (
    settings: AppSettings | ((prev: AppSettings) => AppSettings),
  ) => void;
  replaceSettings: (settings: AppSettings) => void;
  resetSettings: (channelOverride?: string) => void;
}

// === Store ===

interface SettingsStore {
  settings: AppSettings;
  actions: SettingsActions;
}

// Apply URL parameter overrides at store creation time (one-shot, no React lifecycle dependency).
// This handles cases like ?channel=... and ?theme=... from OBS browser source.
const storedSettings = loadSettings(DEFAULT_SETTINGS);
export const initUrlParams = parseUrlParameters();
const initialSettings = applyUrlOverrides(storedSettings, initUrlParams);

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  settings: initialSettings,

  actions: {
    setSettings: (settingOrFn) => {
      const prev = get().settings;
      const next =
        typeof settingOrFn === 'function'
          ? (
              settingOrFn
            )(prev)
          : settingOrFn;
      set({ settings: next });
    },

    replaceSettings: (settings) => {
      set({ settings });
    },

    resetSettings: (channelOverride) => {
      const next = channelOverride
        ? { ...DEFAULT_SETTINGS, channel: channelOverride }
        : { ...DEFAULT_SETTINGS };
      set({ settings: next });
    },
  },
}));

// === Convenience selectors ===

const selectSettings = (s: SettingsStore) => s.settings;
const selectSettingsActions = (s: SettingsStore) => s.actions;
