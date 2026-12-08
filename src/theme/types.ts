import React from 'react';

export interface Theme {
  id: string;
  name: string;
  variations: string[];
  accentColors: string[];
  generative?: boolean;
}

export interface ActiveThemeConfig {
  themeId: string;
  variationIndex: number;
  accentIndex: number;
  materialYouSourceColor?: string;
}

export interface ThemeContextValue {
  activeTheme: Theme;
  activeVariation: string;
  activeAccent: string;
  materialYouSourceColor?: string;
  availableThemes: Theme[];
  config: ActiveThemeConfig;
  handleThemeSelection: (themeId: string) => void;
  cycleAccentColor: () => void;
  setMaterialYouSourceColor: (color: string) => void;
  setThemeConfig: React.Dispatch<React.SetStateAction<ActiveThemeConfig>>;
}
