import React from 'react';
import { SketchyCheckbox, SketchyInput, SketchySelect, SketchySlider } from './SketchyUI';
import {
  ROUGH_SETTING_FIELDS,
  normalizeRoughSettings,
  type RoughSettingKey,
  type RoughSettings,
} from '../vendor/svg-roughifier/src/roughSettings';

import { fillControlVisibility } from './SettingsPanel/fillControlVisibility';

interface Props {
  value: RoughSettings;
  onChange: (next: RoughSettings) => void;
}

/** All supported fields come from canonical Uwarp metadata; only applicable ones are mounted. */
export const RoughSettingsFields: React.FC<Props> = ({ value, onChange }) => {
  const fill = fillControlVisibility(value.fillStyle);
  const visible = (key: RoughSettingKey) => {
    switch (key) {
      case 'fillWeight': return fill.patterned;
      case 'hachureAngle': return fill.angle;
      case 'hachureGap': return fill.gap;
      case 'dashOffset': case 'dashGap': return fill.dash;
      case 'zigzagOffset': return fill.zigzag;
      case 'disableMultiStrokeFill': return fill.multiStrokeFill;
      default: return true;
    }
  };
  const update = (key: RoughSettingKey, next: number | boolean | string) =>
    { onChange(normalizeRoughSettings({ ...value, [key]: next }, value)); };

  return (
    <div className="space-y-3" data-rough-settings-fields>
      {(['original', 'advanced'] as const).map(group => (
        <fieldset key={group} className="min-w-0 space-y-2 border-t border-current/20 pt-2">
          <legend className="px-1 font-semibold text-xs">
            {group === 'original' ? 'Uwarp rough settings' : 'Additional preset settings'}
          </legend>
          <div className="grid grid-cols-1 gap-3 @min-[520px]:grid-cols-2">
            {ROUGH_SETTING_FIELDS.filter(field => field.group === group && visible(field.key)).map(field => (
              <div key={field.key} data-rough-key={field.key} className="min-w-0 space-y-1 text-xs" title={field.description}>
                <span className="block leading-tight">{field.label}</span>
                {field.kind === 'boolean' ? (
                  <SketchyCheckbox
                    label={field.label}
                    checked={Boolean(value[field.key])}
                    onChange={checked => { update(field.key, checked); }}
                  />
                ) : field.kind === 'select' ? (
                  <SketchySelect
                    compact
                    ariaLabel={field.label}
                    value={String(value[field.key])}
                    onChange={next => { update(field.key, next); }}
                    options={field.values.map(style => ({ value: style, label: style.replaceAll('-', ' ') }))}
                  />
                ) : (
                  <div className="flex gap-2 items-center min-w-0">
                    <SketchySlider
                      showValue={false}
                      ariaLabel={field.key === 'roughness' || field.key === 'fillWeight'
                        ? field.label : `${field.label} slider`}
                      data-rough-range-key={field.key}
                      className="min-w-0 flex-1"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={Number(value[field.key])}
                      onChange={next => { update(field.key, next); }}
                    />
                    <SketchyInput
                      compact
                      type="number"
                      className="w-20 shrink-0"
                      hint={field.label}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={String(Number(value[field.key]))}
                      onChange={next => {
                        if (!next.trim()) return;
                        const number = Number(next);
                        if (Number.isFinite(number)) update(field.key, number);
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
};