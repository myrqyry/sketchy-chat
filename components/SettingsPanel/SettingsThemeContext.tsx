import React, { createContext, useContext } from 'react';

export interface ThemeColors {
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  accentColor?: string;
  shadowColor?: string;
  surfaceColor?: string;
  primaryContainer?: string;
  secondaryContainer?: string;
  tertiaryContainer?: string;
  inverseSurface?: string;
  inversePrimary?: string;
}

const DEFAULT_THEME_COLORS: ThemeColors = {
  backgroundColor: '#1e1e2e',
  strokeColor: '#1a1a2e',
  textColor: '#cdd6f4',
};

export const SettingsThemeContext = createContext<ThemeColors>(DEFAULT_THEME_COLORS);

const useSettingsTheme = () => useContext(SettingsThemeContext);

export const useThemeColors = useSettingsTheme;

export const SettingsThemeProvider = SettingsThemeContext.Provider;
