import React from 'react';
import type { PremiumStyle } from '../../types';
import {
  SketchyButton,
  SketchyCheckbox,
  SketchyColorInput,
  SketchySelect,
  SketchySlider,
} from '../SketchyUI';
import { SketchyCard } from '../SketchyCard';
import { useThemeColors } from './SettingsThemeContext';

interface Props {
  value: PremiumStyle;
  onChange: (next: PremiumStyle) => void;
}

const SHAPE_OPTIONS = ['rectangle', 'rounded', 'ellipse', 'diamond', 'cloud', 'arc'] as const;
const PARTICLE_OPTIONS = ['sparkle', 'heart', 'star', 'flame', 'snowflake', 'note'] as const;
const labelize = (value: string) => value.replaceAll('-', ' ');

export const PremiumControls: React.FC<Props> = ({ value, onChange }) => {
  const theme = useThemeColors();
  const update = (patch: Partial<PremiumStyle>) => {
    onChange({ ...value, ...patch });
  };
  const sketch = {
    strokeColor: theme.strokeColor,
    textColor: theme.textColor,
  };
  const selectTheme = {
    backgroundColor: theme.surfaceColor || theme.backgroundColor,
    strokeColor: theme.strokeColor,
    textColor: theme.textColor,
  };

  const chip = (
    key: string,
    label: string,
    selected: boolean,
    onClick: () => void,
    ariaLabel?: string,
  ) => (
    <SketchyButton
      key={key}
      onClick={onClick}
      ariaPressed={selected}
      ariaLabel={ariaLabel ?? label}
      variant="secondary"
      size="sm"
      className="[&_button]:!text-sm"
    >
      {label}
    </SketchyButton>
  );

  return (
    <div data-premium-controls className="sketchy-premium-controls space-y-4">
      {/* Border Morph */}
      <SketchyCard className="space-y-3 p-3">
        <SketchyCheckbox
          label="Border Morph"
          checked={!!value.borderMorph}
          onChange={(checked) => { update({
            borderMorph: checked
              ? { shapes: ['rectangle', 'diamond', 'ellipse'], interval: 2.0 }
              : undefined,
          }); }}
          {...sketch}
        />
        {value.borderMorph && (
          <div className="ml-8 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SHAPE_OPTIONS.map((shape) => chip(
                `morph-${shape}`,
                labelize(shape),
                value.borderMorph!.shapes.includes(shape),
                () => {
                  const shapes = value.borderMorph!.shapes.includes(shape)
                    ? value.borderMorph!.shapes.filter((entry) => entry !== shape)
                    : [...value.borderMorph!.shapes, shape];
                  update({ borderMorph: { ...value.borderMorph!, shapes } });
                },
                `Border shape ${shape}`,
              ))}
            </div>
            {value.borderMorph.shapes.length >= 2 && (
            <SketchySlider
              label={`Interval: ${value.borderMorph.interval.toFixed(1)}s`}
              showValue={false}
              min={0.5}
              max={5}
              step={0.1}
              value={value.borderMorph.interval}
              onChange={(interval) => { update({ borderMorph: { ...value.borderMorph!, interval } }); }}
              {...sketch}
            />
            )}
          </div>
        )}
      </SketchyCard>

      {/* Glow */}
      <SketchyCard className="space-y-3 p-3">
        <SketchyCheckbox
          label="Glow"
          checked={!!value.glow}
          onChange={(checked) => { update({
            glow: checked
              ? { color: '#ff6600', intensity: 0.5, pulse: true, pulseSpeed: 1.5 }
              : undefined,
          }); }}
          {...sketch}
        />
        {value.glow && (
          <div className="ml-8 space-y-3">
            <SketchySlider
              label={`Intensity: ${value.glow.intensity.toFixed(2)}`}
              showValue={false}
              min={0}
              max={1}
              step={0.05}
              value={value.glow.intensity}
              onChange={(intensity) => { update({ glow: { ...value.glow!, intensity } }); }}
              {...sketch}
            />
            <SketchyCheckbox
              label="Pulse"
              checked={value.glow.pulse}
              onChange={(pulse) => { update({ glow: { ...value.glow!, pulse } }); }}
              {...sketch}
            />
            {value.glow.pulse && (
              <SketchySlider
                label={`Pulse speed: ${value.glow.pulseSpeed.toFixed(1)}s`}
                showValue={false}
                min={0.5}
                max={4}
                step={0.1}
                value={value.glow.pulseSpeed}
                onChange={(pulseSpeed) => { update({ glow: { ...value.glow!, pulseSpeed } }); }}
                {...sketch}
              />
            )}
          </div>
        )}
      </SketchyCard>

      {/* Fill */}
      <SketchyCard className="space-y-3 p-3">
        <SketchyCheckbox
          label="Fill"
          checked={!!value.fill}
          onChange={(checked) => { update({
            fill: checked
              ? { type: 'gradient', colors: ['#ff0000', '#ffaa00'], speed: 2.0 }
              : undefined,
          }); }}
          {...sketch}
        />
        {value.fill && (
          <div className="ml-8 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {chip('fill-gradient', 'Gradient', value.fill.type === 'gradient', () =>
                { update({ fill: { ...value.fill!, type: 'gradient' } }); }, 'Gradient fill')}
              {chip('fill-cycle', 'Cycle', value.fill.type === 'cycle', () =>
                { update({ fill: { ...value.fill!, type: 'cycle' } }); }, 'Cycle fill')}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {value.fill.colors.map((color, index) => (
                <SketchyColorInput
                  key={`${String(index)}-${color}`}
                  label={`Fill color ${String(index + 1)}`}
                  value={color}
                  onChange={(nextColor) => {
                    const colors = [...value.fill!.colors];
                    colors[index] = nextColor;
                    update({ fill: { ...value.fill!, colors } });
                  }}
                  showHex
                  strokeColor={theme.strokeColor}
                  textColor={theme.textColor}
                />
              ))}
            </div>
            {value.fill.type === "cycle" && (
            <SketchySlider
              label={`Speed: ${value.fill.speed.toFixed(1)}s`}
              showValue={false}
              min={0.5}
              max={5}
              step={0.1}
              value={value.fill.speed}
              onChange={(speed) => { update({ fill: { ...value.fill!, speed } }); }}
              {...sketch}
            />
            )}
          </div>
        )}
      </SketchyCard>

      {/* Particles */}
      <SketchyCard className="space-y-3 p-3">
        <SketchyCheckbox
          label="Particles"
          checked={!!value.particles}
          onChange={(checked) => { update({
            particles: checked
              ? { shapes: ['sparkle', 'star'], density: 5, speed: 1.0 }
              : undefined,
          }); }}
          {...sketch}
        />
        {value.particles && (
          <div className="ml-8 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {PARTICLE_OPTIONS.map((shape) => chip(
                `particle-${shape}`,
                labelize(shape),
                value.particles!.shapes.includes(shape),
                () => {
                  const shapes = value.particles!.shapes.includes(shape)
                    ? value.particles!.shapes.filter((entry) => entry !== shape)
                    : [...value.particles!.shapes, shape];
                  update({ particles: { ...value.particles!, shapes } });
                },
                `Particle shape ${shape}`,
              ))}
            </div>
            {value.particles.shapes.length > 0 && (
            <SketchySlider
              label={`Density: ${String(value.particles.density)}`}
              showValue={false}
              min={1}
              max={12}
              step={1}
              value={value.particles.density}
              onChange={(density) => { update({ particles: { ...value.particles!, density } }); }}
              {...sketch}
            />
            )}
          </div>
        )}
      </SketchyCard>

      {/* Legacy preset fields remain intact but are not exposed until rendered. */}
    </div>
  );
};
