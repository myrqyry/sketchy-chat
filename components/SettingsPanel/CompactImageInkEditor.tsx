import React, { useState } from 'react';
import type { AppSettings } from '../../types';
import { SketchyButton, SketchyCheckbox, SketchySlider } from '../SketchyUI';
import { getImageRoughPreset, type ImageKind, type ImagePresetName } from '../../utils/imageRoughProfiles';
import type { ImageRoughSettings } from '../../vendor/svg-roughifier/src/roughSettings';
import { resolveBadgeInk, updateLinkedInk } from '../../utils/imageInkLink';
import { useThemeColors } from './SettingsThemeContext';
import { ImageRoughOptions } from './ImageRoughOptions';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

type NumericInkKey =
  | 'emoteSizeMultiplier' | 'badgeSizeMultiplier'
  | 'emoteStrokeWidth' | 'badgeStrokeWidth'
  | 'emoteFillWeight' | 'badgeFillWeight'
  | 'emoteRoughness' | 'badgeRoughness';

/**
 * One ink editor switches between two independently persisted profiles.
 * No duplicated visible sliders or advanced control groups.
 */
export const CompactImageInkEditor: React.FC<Props> = ({ settings, setSettings }) => {
  const colors = useThemeColors();
  const [preferred, setPreferred] = useState<ImageKind>('emote');
  const active: ImageKind | null = (
    preferred === 'emote' ? settings.sketchyEmotes : settings.sketchyBadges
  ) ? preferred : settings.sketchyEmotes ? 'emote' : settings.sketchyBadges ? 'badge' : null;

  if (!active) return null;

  const emote = active === 'emote';
  const linked = settings.linkImageRoughSettings;
  const badgeInk = resolveBadgeInk(settings);
  const fields = emote ? {
    size: 'emoteSizeMultiplier' as const,
    stroke: 'emoteStrokeWidth' as const,
    fillWeight: 'emoteFillWeight' as const,
    roughness: 'emoteRoughness' as const,
  } : {
    size: 'badgeSizeMultiplier' as const,
    stroke: 'badgeStrokeWidth' as const,
    fillWeight: 'badgeFillWeight' as const,
    roughness: 'badgeRoughness' as const,
  };

  const update = (key: NumericInkKey, value: number) =>
    { setSettings(current => {
      const rounded = Number(value.toFixed(2));
      if (current.linkImageRoughSettings && (key === 'badgeRoughness' || key === 'badgeFillWeight')) {
        return { ...current, [key === 'badgeRoughness' ? 'emoteRoughness' : 'emoteFillWeight']: rounded };
      }
      return { ...current, [key]: rounded };
    }); };

  const applyPreset = (preset: ImagePresetName) => {
    const profile = getImageRoughPreset(active, preset);
    setSettings(current => current.linkImageRoughSettings
      ? updateLinkedInk(current, profile)
      : emote ? {
      ...current,
      emoteRoughness: profile.roughness,
      emoteFillWeight: profile.fillWeight,
      imageRoughOptions: profile.roughOptions,
    } : {
      ...current,
      badgeRoughness: profile.roughness,
      badgeFillWeight: profile.fillWeight,
      badgeRoughOptions: profile.roughOptions,
    });
  };

  const isSelectedPreset = (preset: ImagePresetName) => {
    const profile = getImageRoughPreset(active, preset);
    const options = emote ? settings.imageRoughOptions : badgeInk.roughOptions;
    return (emote ? settings.emoteRoughness : badgeInk.roughness) === profile.roughness
      && (emote ? settings.emoteFillWeight : badgeInk.fillWeight) === profile.fillWeight
      && Object.entries(profile.roughOptions).every(([key, value]) =>
        options[key as keyof ImageRoughSettings] === value);
  };

  const presets: readonly (readonly [ImagePresetName, string])[] = emote
    ? ([['noto', 'Noto'], ['soft', 'Soft'], ['bold', 'Bold']] as const)
    : ([['fine', 'Fine'], ['soft', 'Soft'], ['bold', 'Bold']] as const);

  const controls: { key: NumericInkKey; label: string; min: number; max: number; step: number }[] = [
    { key: fields.size, label: 'Size', min: 0.5, max: 3, step: 0.1 },
    { key: fields.stroke, label: 'Stroke', min: 0.1, max: 10, step: 0.1 },
  ];
  // Classic rendering has no full Roughifier controls; keep its legacy
  // roughness and fill weight available without duplicating them in Noto mode.
  if (settings.imageVectorStyle !== 'noto') controls.push(
    { key: fields.fillWeight, label: 'Fill weight', min: 0, max: 5, step: 0.1 },
    { key: fields.roughness, label: 'Roughness', min: 0.2, max: 5, step: 0.1 },
  );

  return (
    <div data-media-ink-editor data-active-kind={active} data-linked-ink={String(linked)} className="min-w-0 space-y-2">
      {settings.sketchyEmotes && settings.sketchyBadges && (
        <SketchyCheckbox
          label="Share Rough ink across emotes, emoji & badges"
          checked={linked}
          onChange={checked => { setSettings(current => ({...current, linkImageRoughSettings: checked})); }}
        />
      )}
      {linked ? (
        <div data-shared-ink-editor className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">Shared media ink</div>
          <div className="grid grid-cols-1 gap-2 @min-[520px]:grid-cols-2">
            {([
              ['emoteSizeMultiplier', 'Emote size', 0.5, 3],
              ['badgeSizeMultiplier', 'Badge size', 0.5, 3],
              ['emoteStrokeWidth', 'Emote stroke', 0.1, 10],
              ['badgeStrokeWidth', 'Badge stroke', 0.1, 10],
            ] as const).filter(([key]) => key !== 'emoteStrokeWidth' || settings.sketchyEmotes)
              .filter(([key]) => key !== 'badgeStrokeWidth' || settings.sketchyBadges)
              .map(([key, label, min, max]) => (
              <SketchySlider key={key} compact label={label} showValue={false}
                min={min} max={max} step={0.1} value={settings[key]}
                onChange={value => { update(key, value); }}
                strokeColor={colors.strokeColor} textColor={colors.textColor} />
            ))}
          </div>
          {settings.imageVectorStyle === 'noto' ? (
            <ImageRoughOptions
              kind="emote"
              value={{ ...settings.imageRoughOptions,
                roughness: settings.emoteRoughness,
                fillWeight: settings.emoteFillWeight }}
              onChange={next => {
                const { roughness, fillWeight, ...roughOptions } = next;
                setSettings(current => updateLinkedInk(current, {roughness, fillWeight, roughOptions}));
              }}
            />
          ) : (
            <div className="space-y-2">
              <SketchySlider compact label="Roughness" showValue={false}
                min={0.2} max={5} step={0.1} value={settings.emoteRoughness}
                onChange={value => { update('emoteRoughness', value); }}
                strokeColor={colors.strokeColor} textColor={colors.textColor} />
              <SketchySlider compact label="Fill weight" showValue={false}
                min={0} max={5} step={0.1} value={settings.emoteFillWeight}
                onChange={value => { update('emoteFillWeight', value); }}
                strokeColor={colors.strokeColor} textColor={colors.textColor} />
            </div>
          )}
        </div>
      ) : (
      <>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex gap-1.5" role="group" aria-label="Image type to edit">
          {settings.sketchyEmotes && (
            <SketchyButton ariaLabel="Edit emotes" ariaPressed={emote}
              onClick={() => { setPreferred('emote'); }} variant={emote ? 'primary' : 'secondary'}
              size="sm" className="[&_button]:!text-base">
              Emotes
            </SketchyButton>
          )}
          {settings.sketchyBadges && (
            <SketchyButton ariaLabel="Edit badges" ariaPressed={!emote}
              onClick={() => { setPreferred('badge'); }} variant={!emote ? 'primary' : 'secondary'}
              size="sm" className="[&_button]:!text-base">
              Badges
            </SketchyButton>
          )}
        </div>
        {settings.imageVectorStyle === 'noto' && (
          <div className="flex flex-wrap gap-1" aria-label={emote ? 'Emote ink presets' : 'Badge ink presets'}>
            {presets.map(([preset, label]) => (
              <SketchyButton key={preset}
                ariaLabel={`${label} ${active}`}
                ariaPressed={isSelectedPreset(preset)}
                onClick={() => { applyPreset(preset); }}
                variant="secondary" size="sm" className="[&_button]:!text-base">
                {label}
              </SketchyButton>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1" data-compact-ink-controls>
        {controls.map(({ key, label, min, max, step }) => (
          <div key={key} data-compact-ink-control className="min-w-0">
            <SketchySlider compact label={label} showValue={false}
              min={min} max={max} step={step}
              value={linked && (key === 'badgeRoughness' || key === 'badgeFillWeight')
                ? settings[key === 'badgeRoughness' ? 'emoteRoughness' : 'emoteFillWeight']
                : settings[key]} onChange={value => { update(key, value); }}
              strokeColor={colors.strokeColor} textColor={colors.textColor} />
          </div>
        ))}
      </div>

      {settings.imageVectorStyle === 'noto' && (
        <ImageRoughOptions
          kind={active}
          value={{
            ...(emote ? settings.imageRoughOptions : badgeInk.roughOptions),
            roughness: emote ? settings.emoteRoughness : badgeInk.roughness,
            fillWeight: emote ? settings.emoteFillWeight : badgeInk.fillWeight,
          }}
          onChange={next => {
            const { roughness, fillWeight, ...roughOptions } = next;
            setSettings(current => current.linkImageRoughSettings
              ? updateLinkedInk(current, { roughness, fillWeight, roughOptions })
              : emote
                ? { ...current, emoteRoughness: roughness, emoteFillWeight: fillWeight, imageRoughOptions: roughOptions }
                : { ...current, badgeRoughness: roughness, badgeFillWeight: fillWeight, badgeRoughOptions: roughOptions });
          }}
        />
      )}
      </>
      )}
    </div>
  );
};
