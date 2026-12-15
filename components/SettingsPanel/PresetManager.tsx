import React, { useState, useRef } from 'react';
import { AppSettings } from '../../types';
import {normalizeEmoteFrameThreshold} from '../../utils/emoteFramePolicy';
import { DEFAULT_SETTINGS } from './constants';
import { SketchyButton, SketchyInput } from '../SketchyUI';
import { SketchyCard } from '../SketchyCard';
import {normalizeAnimationPreset,normalizeExitAnimation} from '../../utils/animationCuration';
import { normalizeRoughSettings, getPresetRoughSettings } from '../../vendor/svg-roughifier/src/roughSettings';
import { mergeLegacyBadgeSettings } from '../../utils/imageRoughProfiles';
import { normalizePrintMaterial } from '../../utils/printMaterials';
import { decodePortablePreset, encodePortablePreset, MAX_PRESET_BYTES } from '../../utils/portablePreset';

const PRESETS_KEY = 'sketchy-chat-presets:v1';

export interface SavedPreset {
  id: string;
  name: string;
  settings: AppSettings;
  createdAt: number;
}

const generateId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch (error) {
      console.warn('crypto.randomUUID() failed, using fallback:', error);
    }
  }
  // Fallback for environments without crypto.randomUUID
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
};

const savePreset = (name: string, settings: AppSettings): SavedPreset => {
  try {
    // Validate settings before saving
    if (!name || typeof name !== 'string') {
      throw new Error('Preset name must be a non-empty string');
    }
    
    // Validate required AppSettings fields
    const requiredFields = ['channel', 'maxMessages', 'hideAfter', 'opacity', 'roughness', 'bowing',
      'fillStyle', 'hachureAngle', 'hachureGap', 'strokeWidth',
      'sketchPreset', 'disableMultiStroke', 'disableMultiStrokeFill', 'preserveVertices',
      'fillWeight', 'fillShapeRoughnessGain', 'emoteStrokeWidth', 'badgeStrokeWidth',
      'strokeLineDashOffset', 'strokeDashPreset', 'customStrokeDash', 'animateScribble',
      'entryAnimation', 'exitAnimation', 'boilIntensity', 'animationSpeed', 'variationIntensity',
      'themeColor', 'alertDoodle', 'triggerRules', 'chatMode', 'doodleEnabled', 'doodleDensity',
      'messageTailEnabled', 'shadowEnabled', 'shadowIntensity', 'messageShape',
      'userColorMessageBoxes', 'sevenTVPaintsEnabled', 'sketchyEmotes', 'sketchyBadges', 'optimizeLongEmotes', 'emoteFrameThreshold', 'emoteRoughness', 'emoteFillWeight', 'badgeFillWeight', 'imageVectorStyle', 'imageRoughOptions', 'badgeRoughness', 'badgeRoughOptions', 'messageSeedOffset', 'autoHighlightKeywords',
      'autoHighlightUsers', 'autoHighlightNumbers', 'autoHighlightEmotes', 'annotationStyle',
      'dimensionPreset', 'customMessageWidth', 'emoteSizeMultiplier', 'badgeSizeMultiplier', 'textSizeMultiplier',
      'enableTextWrapping', 'maxMessageLines', 'messageFont', 'boilFrequency', 'annotationStagger', 'forceHighDensity',
      // Curve settings
      'curveStepCount', 'curveFitting',
      // Fill dash & simplification
      'fillLineDash', 'fillLineDashOffset', 'simplification',
      // Fill style specific
      'dashOffset', 'dashGap', 'zigzagOffset'];
    
    const missingFields = requiredFields.filter(field => !(field in settings));
    if (missingFields.length > 0) {
      throw new Error(`Missing required fields in settings: ${missingFields.join(', ')}`);
    }

    const presets = getPresets();
    const newPreset: SavedPreset = {
      id: generateId(),
      name,
      settings,
      createdAt: Date.now()
    };

    presets.push(newPreset);
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    return newPreset;
  } catch (error) {
    if (error instanceof Error) {
      console.warn('Failed to save preset to localStorage:', error.message);
    } else {
      console.warn('Failed to save preset to localStorage:', error);
    }
    throw error;
  }
};

const getPresets = (): SavedPreset[] => {
  try {
    const stored = localStorage.getItem(PRESETS_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    
    // Validate parsed data structure
    if (!Array.isArray(parsed)) {
      console.warn('Invalid presets data format: expected array');
      return [];
    }
    
    // Validate each preset has required fields
    return parsed.filter((preset: any): preset is SavedPreset => {
      if (!preset || typeof preset !== 'object') {
        console.warn('Invalid preset entry: not an object');
        return false;
      }
      
      const requiredPresetFields = ['id', 'name', 'settings', 'createdAt'];
      const hasAllFields = requiredPresetFields.every(field => field in preset);
      
      if (!hasAllFields) {
        console.warn('Invalid preset entry: missing required fields');
        return false;
      }
      
      // Validate settings object
      if (!preset.settings || typeof preset.settings !== 'object') {
        console.warn('Invalid preset entry: settings is not an object');
        return false;
      }
      
      return true;
    });
  } catch (error) {
    if (error instanceof Error) {
      console.warn('Failed to read presets from localStorage:', error.message);
    } else {
      console.warn('Failed to read presets from localStorage:', error);
    }
    return [];
  }
};

const deletePreset = (id: string): void => {
  try {
    if (!id || typeof id !== 'string') {
      throw new Error('Preset ID must be a non-empty string');
    }
    
    const presets = getPresets().filter(p => p.id !== id);
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch (error) {
    if (error instanceof Error) {
      console.warn('Failed to delete preset from localStorage:', error.message);
    } else {
      console.warn('Failed to delete preset from localStorage:', error);
    }
    throw error;
  }
};

interface PresetManagerProps {
  settings: AppSettings;
  onLoad: (settings: AppSettings) => void;
  strokeColor?: string;
  textColor?: string;
  /** Align the editor with adjacent channel settings on the Basic grid. */
  compact?: boolean;
}

export const PresetManager: React.FC<PresetManagerProps> = ({
  settings,
  onLoad,
  strokeColor = '#000',
  textColor = '#000',
  compact = false,
}) => {
  const [presets, setPresets] = useState<SavedPreset[]>(() => getPresets());
  const [presetName, setPresetName] = useState('');
  const [fileStatus, setFileStatus] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    try {
      const text = encodePortablePreset(settings);
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'sketchy-chat-preset.json';
      anchor.click();
      setTimeout(() => { URL.revokeObjectURL(url); }, 100);
      setFileStatus('Preset exported.');
    } catch (error) {
      setFileStatus(error instanceof Error ? error.message : 'Could not export preset.');
    }
  };

  const handleImport = async (file: File) => {
    setFileBusy(true);
    try {
      if (file.size > MAX_PRESET_BYTES) throw new Error('Preset exceeds the 2 MB limit.');
      const imported = decodePortablePreset(await file.text(), settings);
      onLoad(imported);
      setFileStatus('Preset loaded into the editor. Apply to save changes.');
    } catch (error) {
      setFileStatus(error instanceof Error ? error.message : 'Could not import preset.');
    } finally {
      setFileBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };


  const handleSave = () => {
    if (!presetName.trim()) return;
    try {
      savePreset(presetName, settings);
      setPresets(getPresets());
      setPresetName('');
    } catch (error) {
      console.error('Failed to save preset:', error);
    }
  };

  const handleDelete = (id: string) => {
    try {
      deletePreset(id);
      setPresets(getPresets());
    } catch (error) {
      console.error('Failed to delete preset:', error);
    }
  };

  const handleLoad = (presetSettings: Partial<AppSettings>) => {
    // Existing saved presets predate newer controls; preserve their values
    // while supplying defaults for fields added after the preset was created.
    const oldFill = typeof presetSettings.fillWeight === 'number'
      ? presetSettings.fillWeight : DEFAULT_SETTINGS.fillWeight;
    onLoad({
      ...DEFAULT_SETTINGS,
      ...presetSettings,
      printMaterial: normalizePrintMaterial(presetSettings.printMaterial),
      printMaterialPalette: typeof presetSettings.printMaterialPalette === "boolean" ? presetSettings.printMaterialPalette : true,
      optimizeLongEmotes: typeof presetSettings.optimizeLongEmotes === 'boolean' ? presetSettings.optimizeLongEmotes : DEFAULT_SETTINGS.optimizeLongEmotes,
      emoteFrameThreshold: normalizeEmoteFrameThreshold(presetSettings.emoteFrameThreshold),
      emoteRoughness: presetSettings.emoteRoughness ?? 2.7,
      emoteFillWeight: presetSettings.emoteFillWeight ?? oldFill,
      badgeFillWeight: presetSettings.badgeFillWeight ?? oldFill,
      imageVectorStyle: presetSettings.imageVectorStyle === 'classic' ? 'classic' : 'noto',
      badgeRoughness: typeof presetSettings.badgeRoughness === 'number' && Number.isFinite(presetSettings.badgeRoughness)
        ? presetSettings.badgeRoughness : mergeLegacyBadgeSettings(presetSettings.roughness ?? DEFAULT_SETTINGS.roughness, presetSettings.imageRoughOptions ?? DEFAULT_SETTINGS.imageRoughOptions).roughness,
      badgeRoughOptions: (() => {
        const prior = presetSettings.badgeRoughOptions ?? presetSettings.imageRoughOptions ?? DEFAULT_SETTINGS.imageRoughOptions;
        const { roughness: _roughness, fillWeight: _fillWeight, ...values } = normalizeRoughSettings(prior, { ...getPresetRoughSettings(), ...DEFAULT_SETTINGS.badgeRoughOptions });
        return values;
      })(),
      messageSeedOffset: typeof presetSettings.messageSeedOffset === 'number' && Number.isInteger(presetSettings.messageSeedOffset)
        ? presetSettings.messageSeedOffset : 0,
      imageRoughOptions: (() => {
        const { roughness: _roughness, fillWeight: _fillWeight, ...options } = normalizeRoughSettings(
          presetSettings.imageRoughOptions,
          { ...getPresetRoughSettings(), ...DEFAULT_SETTINGS.imageRoughOptions },
        );
        return options;
      })(),
      entryAnimation: normalizeAnimationPreset(presetSettings.entryAnimation),
      exitAnimation: normalizeExitAnimation(presetSettings.exitAnimation),
    });
  };

  return (
    <div className={compact ? 'space-y-1' : 'space-y-2 mt-4 border-t-2 pt-2'} style={{ borderColor: strokeColor + '40' }}>
      <h3 className={compact ? 'font-black text-lg' : 'font-black text-xl'} style={{ color: textColor }}>Settings Presets</h3>
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <SketchyInput
            value={presetName}
            onChange={setPresetName}
            hint="New preset name…"
            strokeColor={strokeColor}
          />
        </div>
        <SketchyButton onClick={handleSave} size="sm" variant="default">Save Current</SketchyButton>
      </div>

      <div className="flex flex-wrap gap-2">
        <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Preset JSON file"
          onChange={event => { const file = event.target.files?.[0]; if (file) void handleImport(file); }} />
        <SketchyButton onClick={() => { fileInput.current?.click(); }} size="sm" disabled={fileBusy}>Import JSON</SketchyButton>
        <SketchyButton onClick={handleExport} size="sm" disabled={fileBusy}>Export JSON</SketchyButton>
      </div>
      <p className="sketch-help-text text-sm">Preset files include stickers, custom rules and premium settings, not your channel or credentials.</p>
      {fileStatus !== '' && <p role="status" className="text-xs">{fileStatus}</p>}

      {presets.length > 0 && (
        <div className="space-y-1 max-h-32 overflow-y-auto mt-2">
          {presets.map(preset => (
            <SketchyCard key={preset.id} className="flex justify-between items-center p-2">
              <SketchyButton
                onClick={() => { handleLoad(preset.settings); }}
                size="sm"
                variant="default"
                className="min-w-0 flex-1 [&_button]:!justify-start [&_button]:!text-base"
              >
                {preset.name}
              </SketchyButton>
              <SketchyButton
                onClick={() => { handleDelete(preset.id); }}
                size="sm"
                variant="default"
                ariaLabel={`Delete preset ${preset.name}`}
                className="ml-2 opacity-60 hover:opacity-100"
              >
                ×
              </SketchyButton>
            </SketchyCard>
          ))}
        </div>
      )}
    </div>
  );
};
