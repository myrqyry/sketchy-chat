import React from 'react';
import { SketchyCheckbox, SketchyInput, SketchySelect, SketchySlider } from '../SketchyUI';
import {
  normalizeRoughSettings,
  ROUGH_SETTING_FIELDS,
  type RoughSettingKey,
  type RoughSettings,
} from '../../vendor/svg-roughifier/src/roughSettings';
import { fillControlVisibility } from './fillControlVisibility';
import type { ImageKind } from '../../utils/imageRoughProfiles';

interface Props {
  kind: ImageKind;
  value: RoughSettings;
  onChange: (next: RoughSettings) => void;
}

/** The standalone Roughifier's complete 16-field form, embedded once for the
 * selected live image type, with inactive fill parameters hidden. Size and stroke remain image-only controls above it. */
const groups = (['original', 'advanced'] as const).map(group => ({
  name: group,
  fields: ROUGH_SETTING_FIELDS.filter(field => field.group === group),
}));

export const ImageRoughOptions: React.FC<Props> = ({ kind, value, onChange }) => {
  const fill = fillControlVisibility(value.fillStyle);
  const visible = (key: RoughSettingKey) => {
    // Fill weight stays available even for solid fills: zero removes fill.
    switch (key) {
      case 'fillStyle': return value.fillWeight > 0;
      case 'hachureAngle': return value.fillWeight > 0 && fill.angle;
      case 'hachureGap': return value.fillWeight > 0 && fill.gap;
      case 'dashOffset': case 'dashGap': return value.fillWeight > 0 && fill.dash;
      case 'zigzagOffset': return value.fillWeight > 0 && fill.zigzag;
      case 'disableMultiStrokeFill': return value.fillWeight > 0 && fill.multiStrokeFill;
      default: return true;
    }
  };
  const update = (key: RoughSettingKey, nextValue: number | boolean | string) =>
    { onChange(normalizeRoughSettings({ ...value, [key]: nextValue }, value)); };

  return (
    <div className="min-w-0 space-y-2" data-noto-rough-settings data-image-kind={kind}>
      {groups.map(group => (
        <fieldset key={group.name} className="min-w-0 space-y-1 border-t border-current/20 pt-2">
          <legend className="px-1 text-sm font-semibold">
            {group.name === 'original' ? 'Rough settings' : 'Additional parameters'}
          </legend>
          {group.fields.filter(field => visible(field.key)).map(field => field.kind === 'boolean' ? (
            <div key={field.key} data-rough-key={field.key} className="min-w-0" title={field.description}>
              <SketchyCheckbox
                label={field.label}
                checked={Boolean(value[field.key])}
                onChange={checked => { update(field.key, checked); }}
              />
            </div>
          ) : (
            <div key={field.key}
              data-rough-key={field.key}
              className="grid min-w-0 grid-cols-[minmax(5.5rem,1fr)_minmax(0,1.4fr)] items-center gap-2 py-0.5 text-xs"
              title={field.description}
            >
              <span className="min-w-0 leading-tight">{field.label}</span>
              {field.kind === 'select' ? (
                <SketchySelect
                  compact
                  ariaLabel={field.label}
                  value={String(value[field.key])}
                  onChange={nextValue => { update(field.key, nextValue); }}
                  options={field.values.map(style => ({ value: style, label: style.replaceAll('-', ' ') }))}
                />
              ) : (() => {
                const step = field.key === 'roughness' || field.key === 'fillWeight' ? 0.1 : field.step;
                const exactLabel = field.key === 'roughness' || field.key === 'fillWeight'
                  ? `${field.label} exact value` : field.label;
                return (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <SketchySlider
                      showValue={false}
                      ariaLabel={field.key === 'roughness' || field.key === 'fillWeight'
                        ? field.label : `${field.label} slider`}
                      data-rough-range-key={field.key}
                      className="min-w-0 flex-1"
                      min={field.min}
                      max={field.max}
                      step={step}
                      value={Number(value[field.key])}
                      onChange={nextValue => { update(field.key, nextValue); }}
                    />
                    <SketchyInput
                      compact
                      type="number"
                      className="w-16 shrink-0"
                      hint={exactLabel}
                      min={field.min}
                      max={field.max}
                      step={step}
                      value={String(Number(value[field.key]))}
                      onChange={nextValue => {
                        if (!nextValue.trim()) return;
                        const number = Number(nextValue);
                        if (Number.isFinite(number)) update(field.key, number);
                      }}
                    />
                  </span>
                );
              })()}
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
};