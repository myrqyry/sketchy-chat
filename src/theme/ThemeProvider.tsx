import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_THEME_ID, THEMES } from './themes';
import type { ActiveThemeConfig, ThemeContextValue } from './types';
import { generateMaterialPalette } from './color';

export const DEFAULT_THEME_STORAGE_KEY = 'myrqyry-theme-config';

const DEFAULT_CONFIG: ActiveThemeConfig = {
  themeId: DEFAULT_THEME_ID,
  variationIndex: 0,
  accentIndex: 0,
  materialYouSourceColor: '#8B5CF6',
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

function sanitizeThemeConfig(config: Partial<ActiveThemeConfig> | null | undefined): ActiveThemeConfig {
  const merged: ActiveThemeConfig = { ...DEFAULT_CONFIG, ...(config ?? {}) };
  const theme = THEMES.find((candidate) => candidate.id === merged.themeId) ?? THEMES[0];

  return {
    ...merged,
    themeId: theme.id,
    variationIndex: Math.max(0, Math.min(merged.variationIndex ?? 0, theme.variations.length - 1)),
    accentIndex: Math.max(0, Math.min(merged.accentIndex ?? 0, theme.accentColors.length - 1)),
    materialYouSourceColor:
      merged.materialYouSourceColor && /^#[0-9a-f]{6}$/i.test(merged.materialYouSourceColor)
        ? merged.materialYouSourceColor
        : DEFAULT_CONFIG.materialYouSourceColor,
  };
}

function getInitialThemeConfig(storageKey: string): ActiveThemeConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;

  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return DEFAULT_CONFIG;
    return sanitizeThemeConfig(JSON.parse(saved));
  } catch (error) {
    console.error('Failed to read theme config from localStorage', error);
    return DEFAULT_CONFIG;
  }
}

export interface ThemeProviderProps {
  children: React.ReactNode;
  storageKey?: string;
  materialStyleTagId?: string;
  transitionClassName?: string;
}

export function ThemeProvider({
  children,
  storageKey = DEFAULT_THEME_STORAGE_KEY,
  materialStyleTagId = 'material-you-theme',
  transitionClassName = 'theme-transition',
}: ThemeProviderProps) {
  const [activeConfig, setActiveConfig] = useState<ActiveThemeConfig>(() => getInitialThemeConfig(storageKey));

  const { activeTheme, activeVariation, activeAccent } = useMemo(() => {
    const theme = THEMES.find((candidate) => candidate.id === activeConfig.themeId) ?? THEMES[0];
    return {
      activeTheme: theme,
      activeVariation: theme.variations[activeConfig.variationIndex] ?? theme.variations[0],
      activeAccent: theme.accentColors[activeConfig.accentIndex] ?? theme.accentColors[0],
    };
  }, [activeConfig]);

  useEffect(() => {
    const doc = document.documentElement;
    let styleTag = document.getElementById(materialStyleTagId) as HTMLStyleElement | null;

    doc.classList.add(transitionClassName);

    if (activeTheme.generative && activeConfig.materialYouSourceColor) {
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = materialStyleTagId;
        document.head.appendChild(styleTag);
      }

      const palette = generateMaterialPalette(activeConfig.materialYouSourceColor);
      const cssVariables = Object.entries(palette)
        .map(([key, value]) => `${key}: ${value};`)
        .join('\n');

      styleTag.innerHTML = `:root { ${cssVariables} }`;
      doc.removeAttribute('data-theme');
      doc.removeAttribute('data-variation');
      doc.removeAttribute('data-accent');
    } else {
      if (styleTag) styleTag.innerHTML = '';
      doc.setAttribute('data-theme', activeTheme.id);
      doc.setAttribute('data-variation', activeVariation);
      doc.setAttribute('data-accent', activeAccent);
    }

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(activeConfig));
    } catch (error) {
      console.error('Failed to save theme config to localStorage', error);
    }
  }, [activeTheme, activeVariation, activeAccent, activeConfig, materialStyleTagId, storageKey, transitionClassName]);

  const handleThemeSelection = useCallback((clickedThemeId: string) => {
    setActiveConfig((currentConfig) => {
      const theme = THEMES.find((candidate) => candidate.id === clickedThemeId);
      if (!theme) return currentConfig;

      if (clickedThemeId !== currentConfig.themeId) {
        return { ...currentConfig, themeId: clickedThemeId, variationIndex: 0, accentIndex: 0 };
      }

      if (theme.generative) return currentConfig;
      return { ...currentConfig, variationIndex: (currentConfig.variationIndex + 1) % theme.variations.length };
    });
  }, []);

  const cycleAccentColor = useCallback(() => {
    setActiveConfig((currentConfig) => {
      const theme = THEMES.find((candidate) => candidate.id === currentConfig.themeId);
      if (!theme || theme.generative || theme.accentColors.length <= 1) return currentConfig;
      return { ...currentConfig, accentIndex: (currentConfig.accentIndex + 1) % theme.accentColors.length };
    });
  }, []);

  const setMaterialYouSourceColor = useCallback((color: string) => {
    setActiveConfig((currentConfig) => ({ ...currentConfig, materialYouSourceColor: color }));
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({
    activeTheme,
    activeVariation,
    activeAccent,
    materialYouSourceColor: activeConfig.materialYouSourceColor,
    availableThemes: THEMES,
    config: activeConfig,
    handleThemeSelection,
    cycleAccentColor,
    setMaterialYouSourceColor,
    setThemeConfig: setActiveConfig,
  }), [activeTheme, activeVariation, activeAccent, activeConfig, handleThemeSelection, cycleAccentColor, setMaterialYouSourceColor]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
