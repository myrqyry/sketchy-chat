import { useState, useCallback } from 'react';
import { AppSettings, SketchPreset, SKETCH_PRESETS } from '../../../types';

interface UseSketchPresetReturn {
  pendingPreset: SketchPreset | null;
  handlePresetChange: (preset: SketchPreset) => void;
}

export function useSketchPreset(
  draftSettings: AppSettings,
  setDraftSettings: React.Dispatch<React.SetStateAction<AppSettings>>,
): UseSketchPresetReturn {
  const [pendingPreset, setPendingPreset] = useState<SketchPreset | null>(null);

  const handlePresetChange = useCallback(
    (preset: SketchPreset) => {
      if (draftSettings.sketchPreset === 'custom' && preset !== 'custom' && pendingPreset !== preset) {
        setPendingPreset(preset);
        return;
      }
      setPendingPreset(null);

      if (preset !== 'custom') {
        const presetOptions = SKETCH_PRESETS[preset];
        setDraftSettings((s) => ({
          ...s,
          sketchPreset: preset,
          roughness: presetOptions.roughness ?? s.roughness,
          bowing: presetOptions.bowing ?? s.bowing,
          strokeWidth: presetOptions.strokeWidth ?? s.strokeWidth,
          fillStyle: presetOptions.fillStyle ?? s.fillStyle,
          hachureGap: presetOptions.hachureGap ?? s.hachureGap,
          fillWeight: presetOptions.fillWeight ?? s.fillWeight,
          fillShapeRoughnessGain: presetOptions.fillShapeRoughnessGain ?? s.fillShapeRoughnessGain,
          disableMultiStroke: presetOptions.disableMultiStroke ?? s.disableMultiStroke,
          disableMultiStrokeFill: presetOptions.disableMultiStrokeFill ?? s.disableMultiStrokeFill,
          preserveVertices: presetOptions.preserveVertices ?? s.preserveVertices,
        }));
      } else {
        setDraftSettings((s) => ({ ...s, sketchPreset: 'custom' }));
      }
    },
    [draftSettings.sketchPreset, pendingPreset, setDraftSettings],
  );

  return { pendingPreset, handlePresetChange };
}
