import { useMemo, useCallback } from 'react';
import { AppSettings } from '../../../types';

interface UseDashPatternReturn {
  customDashInput: string;
  ensureCustomStrokeDash: (value: number[]) => number[];
  parseDashPattern: (value: string) => void;
  updateCustomStrokeDashValue: (index: number, value: string) => void;
  addCustomStrokeDashValue: () => void;
  removeCustomStrokeDashValue: (index: number) => void;
}

export function useDashPattern(
  draftSettings: AppSettings,
  setDraftSettings: React.Dispatch<React.SetStateAction<AppSettings>>,
): UseDashPatternReturn {
  const customDashInput = useMemo(
    () => draftSettings.customStrokeDash.join(', '),
    [draftSettings.customStrokeDash],
  );

  const ensureCustomStrokeDash = useCallback(
    (value: number[]) => (value.length > 0 ? value : [4, 2]),
    [],
  );

  const parseDashPattern = useCallback(
    (value: string) => {
      const parsed = value
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isFinite(v) && v >= 0);

      setDraftSettings((s) => ({
        ...s,
        strokeDashPreset: 'custom',
        customStrokeDash: parsed,
        sketchPreset: 'custom',
      }));
    },
    [setDraftSettings],
  );

  const updateCustomStrokeDashValue = useCallback(
    (index: number, value: string) => {
      setDraftSettings((s) => ({
        ...s,
        strokeDashPreset: 'custom',
        customStrokeDash: s.customStrokeDash.map((part, partIndex) =>
          partIndex === index ? Math.max(0, Number(value) || 0) : part,
        ),
        sketchPreset: 'custom',
      }));
    },
    [setDraftSettings],
  );

  const addCustomStrokeDashValue = useCallback(() => {
    setDraftSettings((s) => ({
      ...s,
      strokeDashPreset: 'custom',
      customStrokeDash: [...ensureCustomStrokeDash(s.customStrokeDash), 2],
      sketchPreset: 'custom',
    }));
  }, [ensureCustomStrokeDash, setDraftSettings]);

  const removeCustomStrokeDashValue = useCallback(
    (index: number) => {
      setDraftSettings((s) => ({
        ...s,
        strokeDashPreset: 'custom',
        customStrokeDash: s.customStrokeDash.filter((_, partIndex) => partIndex !== index),
        sketchPreset: 'custom',
      }));
    },
    [setDraftSettings],
  );

  return {
    customDashInput,
    ensureCustomStrokeDash,
    parseDashPattern,
    updateCustomStrokeDashValue,
    addCustomStrokeDashValue,
    removeCustomStrokeDashValue,
  };
}
