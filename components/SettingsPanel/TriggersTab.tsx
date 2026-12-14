import React from 'react';
import {
  AppSettings,
  AnnotationEffect,
  BracketPosition,
  TriggerRule,
  ANNOTATION_EFFECT_OPTIONS,
} from '../../types';
import { SketchyInput, SketchyCheckbox, SketchySelect, SketchyButton, SketchyColorInput } from '../SketchyUI';
import { LocalStickerPanel } from './LocalStickerPanel';
import { PanelCard, PanelSection, PanelText } from './PanelPrimitives';
import { SketchyCard } from '../SketchyCard';
import { useThemeColors } from './SettingsThemeContext';

interface BracketLayoutOption {
  value: string;
  label: string;
  brackets: BracketPosition[];
}

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  newRule: Partial<TriggerRule>;
  setNewRule: React.Dispatch<React.SetStateAction<Partial<TriggerRule>>>;
  addTriggerRule: () => void;
  removeRule: (id: string) => void;
  getBracketLayoutValue: (brackets?: BracketPosition[]) => string;
  bracketLayouts: BracketLayoutOption[];
}

export const TriggersTab: React.FC<Props> = React.memo(({
  settings,
  setSettings,
  newRule,
  setNewRule,
  addTriggerRule,
  removeRule,
  getBracketLayoutValue,
  bracketLayouts,
}) => {
  const themeColors = useThemeColors();
  const contentEffect = (effect?: AnnotationEffect) =>
    effect === 'highlight' || effect === 'bracket' || effect === 'strike-through' || effect === 'crossed-off';
  const ruleUsesColor = (rule: Partial<TriggerRule>) => contentEffect(rule.effect) || rule.type === 'keyword';
  const contentRule = contentEffect(newRule.effect);
  return (
    <div className="space-y-6">
      <PanelSection title="Chat commands">
        <PanelText><strong>!bigemote Kappa</strong> — replace Kappa with one available emote or local sticker. Displays enlarged artwork in its own space above the chat for six seconds after preparation. One at a time, with a global cooldown.</PanelText>
      </PanelSection>
      <LocalStickerPanel settings={settings} setSettings={setSettings} />
      <div className="grid grid-cols-1 @min-[720px]:grid-cols-12 gap-6">
        <div className="@min-[720px]:col-span-4 space-y-4">
          <PanelSection title="Smart Defaults">
            <div className="grid grid-cols-1 gap-2 pl-1">
              <SketchyCheckbox
                label="Auto-highlight @mentions"
                checked={settings.autoHighlightUsers}
                onChange={(checked) => { setSettings((s) => ({ ...s, autoHighlightUsers: checked })); }}
                strokeColor={themeColors.strokeColor}
              />
              <SketchyCheckbox
                label="Annotate numbers (123)"
                checked={settings.autoHighlightNumbers}
                onChange={(checked) => { setSettings((s) => ({ ...s, autoHighlightNumbers: checked })); }}
                strokeColor={themeColors.strokeColor}
              />
              <SketchyCheckbox
                label="Circle hyped emotes"
                checked={settings.autoHighlightEmotes}
                onChange={(checked) => { setSettings((s) => ({ ...s, autoHighlightEmotes: checked })); }}
                strokeColor={themeColors.strokeColor}
              />
              <SketchyCheckbox
                label="Highlight hyped words"
                checked={settings.autoHighlightKeywords}
                onChange={(checked) => { setSettings((s) => ({ ...s, autoHighlightKeywords: checked })); }}
                strokeColor={themeColors.strokeColor}
              />
            </div>
            <PanelText className="pl-1 pt-1 italic">These automatic effects don't require custom rules.</PanelText>
            {(settings.autoHighlightUsers || settings.autoHighlightEmotes) && (
            <div className="space-y-1 pt-2">
              <label htmlFor="annotation-style" className="block text-lg font-bold opacity-80 mb-1">Annotation Style</label>
              <SketchySelect
                id="annotation-style"
                value={settings.annotationStyle}
                onChange={(val) => { setSettings((s) => ({ ...s, annotationStyle: val as AnnotationEffect })); }}
                options={ANNOTATION_EFFECT_OPTIONS.map((a) => ({ value: a.id, label: a.label }))}
                strokeColor={themeColors.strokeColor}
                textColor={themeColors.textColor}
                themeColors={themeColors}
              />
            </div>
            )}
          </PanelSection>
        </div>

        <div className="@min-[720px]:col-span-8 space-y-4">
          <PanelCard className="space-y-4">
            <PanelSection
              title="Create Custom Rule"
              action={<SketchyButton onClick={addTriggerRule} variant="primary" size="md" className="transform scale-90">+ Add rule</SketchyButton>}
            >

            <div className="grid grid-cols-1 @min-[420px]:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="trigger-type" className="block text-lg font-bold opacity-80">Trigger Type</label>
                <SketchySelect
                  id="trigger-type"
                  value={String(newRule.type)}
                  onChange={(val) =>
                    { setNewRule((prev) => ({ ...prev, type: val as any, pattern: val === 'role' ? 'mod' : '' })); }
                  }
                  options={[
                    { value: 'keyword', label: 'Keyword', emoji: '📝' },
                    { value: 'user', label: 'Specific User', emoji: '👤' },
                    { value: 'role', label: 'User Role', emoji: '👑' },
                  ]}
                  strokeColor={themeColors.strokeColor}
                  themeColors={themeColors}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="visual-effect" className="block text-lg font-bold opacity-80">Visual Effect</label>
                <SketchySelect
                  id="visual-effect"
                  value={newRule.effect ?? ''}
                  onChange={(val) =>
                    { setNewRule((prev) => ({
                      ...prev,
                      effect: val as any,
                      brackets: val === 'bracket' ? prev.brackets || ['left', 'right'] : prev.brackets,
                    })); }
                  }
                  options={ANNOTATION_EFFECT_OPTIONS.map((eff) => ({ value: eff.id, label: eff.label, emoji: eff.emoji }))}
                  strokeColor={themeColors.strokeColor}
                  themeColors={themeColors}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 @min-[520px]:grid-cols-12 gap-4 items-end">
              <div className={`space-y-2 ${contentRule ? "@min-[520px]:col-span-8" : "@min-[520px]:col-span-12"}`}>
                <label htmlFor="trigger-pattern" className="block text-lg font-bold opacity-80">
                  {newRule.type === 'role' ? 'Select Role' : newRule.type === 'user' ? 'Username' : 'Keyword / Phrase'}
                </label>
                {newRule.type === 'role' ? (
                  <SketchySelect
                    id="trigger-pattern"
                    value={String(newRule.pattern)}
                    onChange={(val) => { setNewRule((prev) => ({ ...prev, pattern: val })); }}
                    options={[
                      { value: 'mod', label: 'Moderators', emoji: '⚔️' },
                      { value: 'sub', label: 'Subscribers', emoji: '💎' },
                    ]}
                    strokeColor={themeColors.strokeColor}
                    themeColors={themeColors}
                  />
                ) : (
                  <SketchyInput
                    id="trigger-pattern"
                    value={String(newRule.pattern)}
                    onChange={(val) => { setNewRule((prev) => ({ ...prev, pattern: val })); }}
                    hint={newRule.type === 'user' ? 'e.g. nightbot' : 'e.g. hello world'}
                    strokeColor={themeColors.strokeColor}
                    textColor={themeColors.textColor}
                  />
                )}
              </div>
              {contentRule && (
              <div className="@min-[520px]:col-span-4 space-y-2">
                <label htmlFor="rule-intensity" className="block text-lg font-bold opacity-80">Intensity</label>
                <SketchyInput
                  id="rule-intensity"
                  type="number"
                  hint="5"
                  min={1}
                  max={10}
                  value={String(newRule.intensity)}
                  onChange={(val) => { setNewRule((prev) => ({ ...prev, intensity: parseInt(val) || 5 })); }}
                  strokeColor={themeColors.strokeColor}
                  textColor={themeColors.textColor}
                />
              </div>
              )}
            </div>

            {(ruleUsesColor(newRule) || newRule.effect === "bracket") && <div className="grid grid-cols-1 @min-[420px]:grid-cols-2 gap-4 pt-2 border-t border-current/5">
              {ruleUsesColor(newRule) && (
              <div className="space-y-2">
                <label htmlFor="custom-color" className="block text-lg font-bold opacity-80">Custom Color</label>
                <div className="flex gap-2 items-center">
                  <SketchyColorInput
                    id="custom-color"
                    label="Custom color"
                    value={newRule.color?.startsWith('#') ? newRule.color : '#ffcc00'}
                    onChange={(color) => { setNewRule(prev => ({ ...prev, color })); }}
                    showHex
                    strokeColor={themeColors.strokeColor}
                    textColor={themeColors.textColor}
                  />
                  <SketchyInput
                    value={newRule.color ?? ''}
                    onChange={(val) => { setNewRule((prev) => ({ ...prev, color: val })); }}
                    hint="#HEX or Color Name"
                    strokeColor={themeColors.strokeColor}
                    textColor={themeColors.textColor}
                    className="flex-1"
                  />
                </div>
              </div>

              )}
              {newRule.effect === 'bracket' && (
                <div className="space-y-2">
                  <label htmlFor="bracket-layout" className="block text-lg font-bold opacity-80">Bracket Layout</label>
                  <SketchySelect
                    id="bracket-layout"
                    value={getBracketLayoutValue(newRule.brackets)}
                    onChange={(val) => {
                      const layout = bracketLayouts.find((option) => option.value === val);
                      setNewRule((prev) => ({ ...prev, brackets: layout?.brackets || ['left', 'right'] }));
                    }}
                    options={bracketLayouts.map((option) => ({ value: option.value, label: option.label }))}
                    strokeColor={themeColors.strokeColor}
                    themeColors={themeColors}
                  />
                </div>
              )}
            </div>}

            {contentRule && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
              {settings.enableTextWrapping && (
              <SketchyCheckbox
                checked={newRule.multiline !== false}
                onChange={(checked) => { setNewRule((prev) => ({ ...prev, multiline: checked })); }}
                label="Span multiple lines"
                strokeColor={themeColors.strokeColor}
              />
              )}
              <SketchyCheckbox
                checked={!!newRule.rtl}
                onChange={(checked) => { setNewRule((prev) => ({ ...prev, rtl: checked })); }}
                label="Right-to-left reveal"
                strokeColor={themeColors.strokeColor}
              />
            </div>
            )}
            </PanelSection>
          </PanelCard>
        </div>
      </div>

      <PanelSection title={`Active Rules (${String(settings.triggerRules.length)})`}>
        <div className="flex-1 h-1 border-b-4 border-current border-dotted opacity-20" />

        <div className="grid grid-cols-1 @min-[720px]:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-2 pb-4">
          {settings.triggerRules.length === 0 ? (
            <PanelCard className="col-span-full py-12 text-center">
              <PanelText className="text-2xl font-bold opacity-30 italic">No active rules found. Create one above!</PanelText>
            </PanelCard>
          ) : (
            settings.triggerRules.map((rule) => {
              const effectMeta = ANNOTATION_EFFECT_OPTIONS.find(e => e.id === rule.effect);
              return (
                <SketchyCard
                  key={rule.id}
                  className="flex justify-between items-center p-3 group transition-colors"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black opacity-60 bg-current/10 px-1.5 rounded">{rule.type}</span>
                      <span className="text-xl font-bold truncate max-w-[150px]">{rule.pattern}</span>
                      <span className="text-lg opacity-40">➞</span>
                      <span className="text-xl font-black italic" style={{ color: rule.color || 'inherit' }}>
                        {effectMeta?.emoji} {effectMeta?.label ?? rule.effect}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-bold opacity-60 italic">
                      {contentEffect(rule.effect) && <span>Intensity: {rule.intensity || 5}</span>}
                      {contentEffect(rule.effect) && rule.rtl && <span>• RTL Reveal</span>}
                      {contentEffect(rule.effect) && settings.enableTextWrapping && rule.multiline === false && <span>• Single Line</span>}
                      {rule.effect === 'bracket' && (rule.brackets?.length ?? 0) > 0 && <span>• Brackets: {rule.brackets?.join(',')}</span>}
                    </div>
                  </div>
                  <SketchyButton
                    onClick={() => { removeRule(rule.id); }}
                    variant="default"
                    size="sm"
                    className="opacity-40 group-hover:opacity-100 transition-opacity ml-4"
                    ariaLabel={`Delete trigger ${rule.pattern}`}
                  >
                    🗑️
                  </SketchyButton>
                </SketchyCard>
              );
            })
          )}
        </div>
      </PanelSection>
    </div>
  );
});
