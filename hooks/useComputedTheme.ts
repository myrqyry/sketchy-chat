import { useEffect, useState } from 'react';

export interface ComputedThemeColors {
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  accentColor: string;
  shadowColor: string;
  surfaceColor: string;
  primaryContainer: string;
  secondaryContainer: string;
  tertiaryContainer: string;
  inverseSurface: string;
  inversePrimary: string;
}

const FALLBACK: ComputedThemeColors = {
  backgroundColor: '#1e1e2e',
  strokeColor: '#11111b',
  textColor: '#cdd6f4',
  accentColor: '#cba6f7',
  shadowColor: 'rgba(0,0,0,0.35)',
  surfaceColor: '#313244',
  primaryContainer: 'rgba(203, 166, 247, 0.2)',
  secondaryContainer: '#313244',
  tertiaryContainer: '#313244',
  inverseSurface: '#cdd6f4',
  inversePrimary: '#cba6f7',
};

function readThemeFromDOM(): ComputedThemeColors {
  if (typeof window === 'undefined') return FALLBACK;

  const root = document.documentElement;
  const cs = getComputedStyle(root);

  const get = (name: string, fallback: string): string => {
    const val = cs.getPropertyValue(name).trim();
    return val || fallback;
  };

  const background = get('--color-background', FALLBACK.backgroundColor);
  const surface = get('--color-surface', FALLBACK.surfaceColor);
  const primary = get('--color-primary', FALLBACK.accentColor);
  const onSurface = get('--color-on-surface', FALLBACK.textColor);
  const border = get('--color-border', FALLBACK.strokeColor);
  const primaryContainer = get('--color-primary-container', FALLBACK.primaryContainer);

  return {
    backgroundColor: background,
    strokeColor: border,
    textColor: onSurface,
    accentColor: primary,
    shadowColor: `rgba(0,0,0,0.35)`,
    surfaceColor: surface,
    primaryContainer,
    secondaryContainer: surface,
    tertiaryContainer: surface,
    inverseSurface: onSurface,
    inversePrimary: primary,
  };
}

export function useComputedTheme(): ComputedThemeColors {
  const [themeColors, setThemeColors] = useState<ComputedThemeColors>(readThemeFromDOM);

  useEffect(() => {
    const raf = requestAnimationFrame(() => { setThemeColors(readThemeFromDOM()); });

    const observer = new MutationObserver(() => {
      setThemeColors(readThemeFromDOM());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-variation', 'data-accent'],
    });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return themeColors;
}