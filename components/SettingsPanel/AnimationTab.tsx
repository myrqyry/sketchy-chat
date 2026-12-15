import React from 'react';
import { AppSettings, AnimationPreset, ExitAnimation, type DeleteAnimation } from '../../types';
import { SketchySlider, SketchyCheckbox, SketchySelect } from '../SketchyUI';
import { PanelCard, PanelSection, PanelText } from './PanelPrimitives';
import { useThemeColors } from './SettingsThemeContext';
import { ANIMATION_PRESETS, EXIT_ANIMATIONS } from './constants';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

export const AnimationTab: React.FC<Props> = React.memo(({ settings, setSettings }) => {
  const themeColors = useThemeColors();
  const selectedEntryAnimation = ANIMATION_PRESETS.find((preset) => preset.id === settings.entryAnimation);
  const selectedExitAnimation = EXIT_ANIMATIONS.find((animation) => animation.id === settings.exitAnimation);

  return (
    <div className="grid grid-cols-1 @min-[720px]:grid-cols-2 gap-8">
      <div className="space-y-6">
        <PanelSection
          title="Global Motion"
          action={
            <SketchyCheckbox
              checked={settings.animateScribble}
              onChange={(checked) => { setSettings((s) => ({ ...s, animateScribble: checked })); }}
              label="Animate ink"
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
          }
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="entry-animation" className="block text-lg font-bold opacity-80 mb-1">Entry Animation</label>
              <SketchySelect
                id="entry-animation"
                value={settings.entryAnimation}
                onChange={(val) => { setSettings((s) => ({ ...s, entryAnimation: val as AnimationPreset })); }}
                options={ANIMATION_PRESETS.map((a) => ({ value: a.id, label: a.label }))}
                strokeColor={themeColors.strokeColor}
                themeColors={themeColors}
              />
              {selectedEntryAnimation && <p className="sketch-help-text text-sm leading-snug">{selectedEntryAnimation.desc}</p>}
            </div>

            <div className="space-y-2">
              <label htmlFor="exit-animation" className="block text-lg font-bold opacity-80 mb-1">Exit Animation</label>
              <SketchySelect
                id="exit-animation"
                value={settings.exitAnimation}
                onChange={(val) => { setSettings((s) => ({ ...s, exitAnimation: val as ExitAnimation })); }}
                options={EXIT_ANIMATIONS.map((a) => ({ value: a.id, label: a.label }))}
                strokeColor={themeColors.strokeColor}
                themeColors={themeColors}
              />
              {selectedExitAnimation && <p className="sketch-help-text text-sm leading-snug">{selectedExitAnimation.desc}</p>}
            </div>

            {settings.animateScribble && (
            <div className="space-y-2">
              <label htmlFor="delete-animation" className="block text-lg font-bold opacity-80 mb-1">Deleted Messages</label>
              <SketchySelect
                id="delete-animation"
                value={settings.deleteAnimation ?? 'mix'}
                onChange={(val) => { setSettings((prev) => ({ ...prev, deleteAnimation: val as DeleteAnimation })); }}
                options={[
                  { value: 'mix', label: '✏️ Mixed: Scribble + Crumple' },
                  { value: 'scribble', label: '✖ Scribble Out' },
                  { value: 'crumple', label: '📄 Paper Crumple' },
                  { value: 'none', label: 'Instant Removal' },
                ]}
                strokeColor={themeColors.strokeColor}
                themeColors={themeColors}
              />
              <p className="sketch-help-text text-sm leading-snug">Only individual moderator deletions. Bans and chat clears still remove immediately.</p>
            </div>
            )}

            <SketchySlider
              label="Animation Speed"
              min={0.2}
              max={3}
              step={0.1}
              value={settings.animationSpeed}
              onChange={(val) => { setSettings((s) => ({ ...s, animationSpeed: val })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
          </div>
        </PanelSection>
      </div>

      <div className="space-y-6">
        <PanelSection title="Hand-Drawn Ink">
          <div className="space-y-4">
            {settings.animateScribble && (
              <div className="space-y-1">
              <SketchySlider
                label={`Ink Boil Intensity: ${String(settings.boilIntensity)}`}
                min={0}
                max={10}
                step={1}
                value={settings.boilIntensity}
                onChange={(val) => { setSettings((s) => ({ ...s, boilIntensity: val })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
              <p className="sketch-help-text text-sm leading-snug">Cycles alternate hand-drawn outlines. The text and bubble surface stay fixed.</p>
            </div>
            )}

            {settings.animateScribble && settings.boilIntensity > 0 && (
            <div className="space-y-1">
              <SketchySlider
                label={`Per-Message Variation: ${settings.boilFrequency.toFixed(1)}`}
                min={0.5}
                max={6}
                step={0.5}
                value={settings.boilFrequency}
                onChange={(val) => { setSettings((s) => ({ ...s, boilFrequency: val })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
              <p className="sketch-help-text text-sm leading-snug">Randomizes animation speed per message. Higher = more variety between messages.</p>
            </div>
            )}

            <div className="space-y-1">
              <SketchySlider
                label={`Line Variation: ${String(settings.variationIntensity)}`}
                min={0}
                max={10}
                step={1}
                value={settings.variationIntensity}
                onChange={(val) => { setSettings((s) => ({ ...s, variationIntensity: val })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
              <p className="sketch-help-text text-sm leading-snug">Varies each message’s stable hand-drawn geometry without swapping styles after entry.</p>
            </div>


          </div>
        </PanelSection>

        {settings.animateScribble && <PanelCard className="mt-auto">
          <PanelText className="mb-1 font-bold opacity-80" >💡 Pro Tip</PanelText>
          <PanelText className="text-base opacity-70 italic">Lower boil intensity and higher variation often looks more "professional" while maintaining the hand-drawn aesthetic.</PanelText>
        </PanelCard>}
      </div>
    </div>
  );
});
