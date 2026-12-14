import React from 'react';
import {
  AppSettings,
  FillStyle,
  SketchPreset,
  STROKE_DASH_PATTERNS,
} from '../../types';
import { SketchyInput, SketchySlider, SketchyCheckbox, SketchySelect, SketchyButton } from '../SketchyUI';
import ScribbleBox from '../ScribbleBox';
import { PanelCard, PanelSection, PanelText } from './PanelPrimitives';
import { useThemeColors } from './SettingsThemeContext';
import { fillControlVisibility } from './fillControlVisibility';
import { parseFillDashPattern } from '../../utils/roughFillDash';
import {
  FILL_STYLES,
  STROKE_DASH_PRESETS_UI,
  SKETCH_PRESET_OPTIONS,
} from './constants';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  customDashInput: string;
  ensureCustomStrokeDash: (value: number[]) => number[];
  parseDashPattern: (value: string) => void;
  updateCustomStrokeDashValue: (index: number, value: string) => void;
  addCustomStrokeDashValue: () => void;
  removeCustomStrokeDashValue: (index: number) => void;
  handlePresetChange: (preset: SketchPreset) => void;
}

export const SketchTab: React.FC<Props> = React.memo(({
  settings,
  setSettings,
  customDashInput,
  ensureCustomStrokeDash,
  parseDashPattern,
  updateCustomStrokeDashValue,
  addCustomStrokeDashValue,
  removeCustomStrokeDashValue,
  handlePresetChange,
}) => {
  const themeColors = useThemeColors();
  const fill = fillControlVisibility(settings.fillStyle);
  // Doodles have their own fill geometry and also consume stroke/fill dash options.
  const drawsDoodles = settings.doodleEnabled && settings.alertDoodle !== 'none';
  const strokeDash = settings.strokeDashPreset === 'custom' ? settings.customStrokeDash : STROKE_DASH_PATTERNS[settings.strokeDashPreset];
  const hasFillDashes = fill.patterned || drawsDoodles;
  const [fillDashInput, setFillDashInput] = React.useState(settings.fillLineDash.join(', '));
  React.useEffect(() => {
    setFillDashInput(settings.fillLineDash.join(', '));
  }, [settings.fillLineDash]);
  const fillDashValid = parseFillDashPattern(fillDashInput) !== null;
  const setFillDashes = (value: string) => {
    setFillDashInput(value);
    const result = parseFillDashPattern(value);
    if (result !== null) {
      setSettings(current => ({ ...current, fillLineDash: result, sketchPreset: 'custom' }));
    }
  };
  return (
    <div data-sketch-style-layout className="sketch-style-layout grid min-w-0 grid-cols-1 @min-[900px]:grid-cols-12">
      <div className="min-w-0 @min-[900px]:col-span-5 space-y-3">
        <PanelSection title="Style Preview">
          <div className="sticky top-0">
            <ScribbleBox
              className="w-full shadow-lg"
              backgroundColor={themeColors.backgroundColor}
              strokeColor={themeColors.strokeColor}
              roughness={settings.roughness}
              bowing={settings.bowing}
              fillStyle={settings.fillStyle}
              strokeWidth={settings.strokeWidth}
              hachureAngle={settings.hachureAngle}
              hachureGap={settings.hachureGap}
              fillWeight={settings.fillWeight}
              seed={42 + settings.messageSeedOffset}
              strokeLineDash={settings.strokeDashPreset === 'custom' ? settings.customStrokeDash : STROKE_DASH_PATTERNS[settings.strokeDashPreset]}
              strokeLineDashOffset={settings.strokeLineDashOffset}
              fillShapeRoughnessGain={settings.fillShapeRoughnessGain}
              disableMultiStroke={settings.disableMultiStroke}
              disableMultiStrokeFill={settings.disableMultiStrokeFill}
              preserveVertices={settings.preserveVertices}
              curveStepCount={settings.curveStepCount}
              curveFitting={settings.curveFitting}
              fillLineDash={settings.fillLineDash}
              fillLineDashOffset={settings.fillLineDashOffset}
              simplification={settings.simplification}
              dashOffset={settings.dashOffset}
              dashGap={settings.dashGap}
              zigzagOffset={settings.zigzagOffset}
              messageShape={settings.messageShape}
            >
              <div className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-linear-to-br from-yellow-400 to-orange-500 shadow-inner" />
                  <div className="space-y-1">
                    <div className="h-3 w-24 bg-current opacity-20 rounded" />
                    <div className="h-2 w-16 bg-current opacity-10 rounded" />
                  </div>
                </div>
                <p className="text-2xl font-bold leading-tight">
                  The quick brown fox <span className="underline decoration-wavy decoration-accent">jumps over</span> the lazy dog.
                </p>
                <div className="flex gap-2 pt-2">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <div key={n} className="w-6 h-6 rounded-sm bg-current opacity-20 transform rotate-3" />
                  ))}
                </div>
              </div>
            </ScribbleBox>
            <PanelText className="mt-3 text-center italic">Changes apply instantly to preview</PanelText>
          </div>
        </PanelSection>

      </div>

      <div className="@container min-w-0 @min-[900px]:col-span-7 space-y-6">
        <PanelSection title="Sketch Style Preset">
          <SketchySelect
            value={settings.sketchPreset}
            onChange={(val) => { handlePresetChange(val as SketchPreset); }}
            options={SKETCH_PRESET_OPTIONS.map((p) => ({ value: p.id, label: `${p.icon} ${p.label}`, emoji: p.icon }))}
            strokeColor={themeColors.strokeColor}
            textColor={themeColors.textColor}
            themeColors={themeColors}
          />
          <PanelText className="opacity-60 text-base italic leading-snug mt-1">
            {SKETCH_PRESET_OPTIONS.find((p) => p.id === settings.sketchPreset)?.desc ?? 'Custom mix of rough.js options'}
          </PanelText>
        </PanelSection>

        <div className="sketch-style-control-grid grid">
            <SketchySlider
              label="Roughness"
              min={0}
              max={5}
              step={0.1}
              value={settings.roughness}
              onChange={(val) => { setSettings((s) => ({ ...s, roughness: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            <SketchySlider
              label="Bowing (Curve)"
              min={0}
              max={5}
              step={0.1}
              value={settings.bowing}
              onChange={(val) => { setSettings((s) => ({ ...s, bowing: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
          </div>

        <PanelSection title="Fill and Stroke">
          <div className="sketch-style-control-grid grid">
            <div className="space-y-1">
              <label htmlFor="fill-style" className="block text-lg font-bold opacity-80 mb-1">Fill Style</label>
              <SketchySelect
                id="fill-style"
                value={settings.fillStyle}
                onChange={(val) => { setSettings((s) => ({ ...s, fillStyle: val as FillStyle, sketchPreset: 'custom' })); }}
                options={FILL_STYLES.map((f) => ({ value: f.id, label: f.label }))}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
                themeColors={themeColors}
              />
            </div>
            <SketchySlider
              label={`Stroke Weight: ${settings.strokeWidth.toFixed(1)}`}
              min={0.5}
              max={8}
              step={0.5}
              value={settings.strokeWidth}
              onChange={(val) => { setSettings((s) => ({ ...s, strokeWidth: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
          </div>
        </PanelSection>

          {fill.gap && (
            <PanelCard className="sketch-style-control-grid grid">
                {fill.angle && (
                <SketchySlider
                  label={`Hachure Angle: ${String(settings.hachureAngle)}°`}
                  min={-180}
                 max={180}
                 value={settings.hachureAngle}
                 onChange={(val) => { setSettings((s) => ({ ...s, hachureAngle: val, sketchPreset: 'custom' })); }}
                 strokeColor={themeColors.strokeColor}
                 textColor={themeColors.textColor}
               />
                )}
                <SketchySlider
                  label={`Hachure Gap: ${String(settings.hachureGap)}`}
                  min={1}
                  max={25}
                  value={settings.hachureGap}
                  onChange={(val) => { setSettings((s) => ({ ...s, hachureGap: val, sketchPreset: 'custom' })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                />
            </PanelCard>
          )}

          <PanelSection title="Line Style Patterns">
            <div className="sketch-style-pattern-grid grid">
              {STROKE_DASH_PRESETS_UI.map((p) => (
                <SketchyButton
                  key={p.id}
                  onClick={() =>
                    { setSettings((s) => ({
                      ...s,
                      strokeDashPreset: p.id,
                      customStrokeDash: p.id === 'custom' ? ensureCustomStrokeDash(s.customStrokeDash) : s.customStrokeDash,
                      sketchPreset: 'custom',
                    })); }
                  }
                  ariaPressed={settings.strokeDashPreset === p.id}
                  ariaLabel={`Stroke dash ${p.label}`}
                  variant="secondary"
                  size="sm"
                  className={`w-full py-2 px-3 text-lg font-black transform transition-all hover:scale-105 active:scale-95 ${
                    settings.strokeDashPreset === p.id ? 'rotate-1' : '-rotate-1 opacity-60 hover:opacity-100'
                  } [&_button]:!text-base`}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                >
                  {p.label}
                </SketchyButton>
              ))}
            </div>

            {settings.strokeDashPreset === 'custom' && (
              <PanelCard className="flex flex-wrap items-center gap-3">
                <SketchyInput
                  value={customDashInput}
                  onChange={parseDashPattern}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                  className="w-full @min-[520px]:w-48"
                />
                <div className="flex flex-wrap gap-2 items-center">
                   {settings.customStrokeDash.map((part, index) => (
                     <SketchyButton
                       key={`ds-${String(part)}`}
                       onClick={() => { removeCustomStrokeDashValue(index); }}
                       size="sm"
                       variant="default"
                       ariaLabel={`Remove dash segment ${String(part)}`}
                       strokeColor={themeColors.strokeColor}
                       textColor={themeColors.textColor}
                       className="[&_button]:!text-base"
                     >
                       {part}
                     </SketchyButton>
                   ))}
                   <SketchyButton
                     onClick={addCustomStrokeDashValue}
                     size="sm"
                     variant="secondary"
                     ariaLabel="Add dash segment"
                     strokeColor={themeColors.strokeColor}
                     textColor={themeColors.textColor}
                   >
                     +
                   </SketchyButton>
                 </div>
              </PanelCard>
            )}
          </PanelSection>

          {fill.patterned && (
          <PanelSection title="Fill Weight">
            <div className="grid grid-cols-1 gap-4">
            <SketchySlider
              label={`Fill Weight: ${settings.fillWeight.toFixed(1)}`}
              min={0.1}
              max={10}
              step={0.1}
              value={settings.fillWeight}
              onChange={(val) => { setSettings((s) => ({ ...s, fillWeight: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            </div>
          </PanelSection>
          )}

          <div className="grid grid-cols-1 @min-[540px]:grid-cols-3 gap-3 pt-2">
            <SketchyCheckbox checked={settings.disableMultiStroke} onChange={(c) => { setSettings((s) => ({ ...s, disableMultiStroke: c, sketchPreset: 'custom' })); }} label="Single Stroke Only" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
            {(fill.multiStrokeFill || drawsDoodles) && (
            <SketchyCheckbox checked={settings.disableMultiStrokeFill} onChange={(c) => { setSettings((s) => ({ ...s, disableMultiStrokeFill: c, sketchPreset: 'custom' })); }} label="Single Fill Only" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
            )}
            <SketchyCheckbox checked={settings.preserveVertices} onChange={(c) => { setSettings((s) => ({ ...s, preserveVertices: c, sketchPreset: 'custom' })); }} label="Snap Endpoints" strokeColor={themeColors.strokeColor} textColor={themeColors.textColor} />
          </div>
        </div>

        {hasFillDashes && (
        <PanelSection title="Fill Dash Pattern">
          <label htmlFor="message-fill-dash" className="block font-bold mb-1">Fill Dash Pattern</label>
          <SketchyInput id="message-fill-dash" hint="Fill Dash Pattern"
            value={fillDashInput} onChange={setFillDashes}
            strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
          />
          <PanelText className="text-sm opacity-70">
            Positive comma-separated dash and gap lengths in pairs, e.g. 4, 2.
            Empty means default. Invalid input is not applied.
          </PanelText>
          {!fillDashValid && <div role="alert" className="text-sm text-red-500">Enter valid pairs of positive numbers (up to 12 entries).</div>}
        </PanelSection>
        )}

        <PanelSection title="Advanced Geometry & Ink">
          <div className="sketch-style-control-grid grid">
            {(settings.fillStyle === 'solid' || settings.fillStyle === 'random') && settings.shadowEnabled && (
            <SketchySlider
              label={'Fill Shape Roughness Gain: ' + settings.fillShapeRoughnessGain.toFixed(2)}
              min={0} max={5} step={0.05}
              value={settings.fillShapeRoughnessGain}
              onChange={val => { setSettings(current => ({...current,fillShapeRoughnessGain:val,sketchPreset:'custom'})); }}
              strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
            />
            )}
            <SketchySlider
              label={'Message Seed Variation: ' + settings.messageSeedOffset}
              min={0} max={9999} step={1}
              value={settings.messageSeedOffset}
              onChange={val => { setSettings(current => ({...current,messageSeedOffset:val,sketchPreset:'custom'})); }}
              strokeColor={themeColors.strokeColor} textColor={themeColors.textColor}
            />
            <SketchySlider
              label={`Curve Steps: ${String(settings.curveStepCount)}`}
              min={3}
              max={20}
              step={1}
              value={settings.curveStepCount}
              onChange={(val) => { setSettings((s) => ({ ...s, curveStepCount: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            <SketchySlider
              label={`Curve Fitting: ${settings.curveFitting.toFixed(2)}`}
              min={0.5}
              max={1}
              step={0.05}
              value={settings.curveFitting}
              onChange={(val) => { setSettings((s) => ({ ...s, curveFitting: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            <SketchySlider
              label={`Simplification: ${settings.simplification.toFixed(2)}`}
              min={0}
              max={1}
              step={0.05}
              value={settings.simplification}
              onChange={(val) => { setSettings((s) => ({ ...s, simplification: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            {hasFillDashes && settings.fillLineDash.length > 0 && (
            <SketchySlider
              label={`Fill Line Dash Offset: ${String(settings.fillLineDashOffset)}`}
              min={0}
              max={50}
              step={1}
              value={settings.fillLineDashOffset}
              onChange={(val) => { setSettings((s) => ({ ...s, fillLineDashOffset: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            )}
            {strokeDash.length > 0 && (
            <SketchySlider
              label={`Stroke Line Dash Offset: ${String(settings.strokeLineDashOffset)}`}
              min={0}
              max={50}
              step={1}
              value={settings.strokeLineDashOffset}
              onChange={(val) => { setSettings((s) => ({ ...s, strokeLineDashOffset: val, sketchPreset: 'custom' })); }}
              strokeColor={themeColors.strokeColor}
              textColor={themeColors.textColor}
            />
            )}
          </div>

          {fill.dash && (
            <div className="sketch-style-control-grid grid mt-4">
              <SketchySlider
                label={`Dash Offset: ${settings.dashOffset === -1 ? 'auto' : settings.dashOffset}`}
                min={-1}
                max={25}
                step={1}
                value={settings.dashOffset}
                onChange={(val) => { setSettings((s) => ({ ...s, dashOffset: val, sketchPreset: 'custom' })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
              <SketchySlider
                label={`Dash Gap: ${settings.dashGap === -1 ? 'auto' : settings.dashGap}`}
                min={-1}
                max={25}
                step={1}
                value={settings.dashGap}
                onChange={(val) => { setSettings((s) => ({ ...s, dashGap: val, sketchPreset: 'custom' })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
            </div>
          )}

          {fill.zigzag && (
            <div className="sketch-style-control-grid grid mt-4">
              <SketchySlider
                label={`Zigzag Offset: ${settings.zigzagOffset === -1 ? 'auto' : settings.zigzagOffset}`}
                min={-1}
                max={25}
                step={1}
                value={settings.zigzagOffset}
                onChange={(val) => { setSettings((s) => ({ ...s, zigzagOffset: val, sketchPreset: 'custom' })); }}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
              />
            </div>
          )}
        </PanelSection>
      </div>
    );
  });
