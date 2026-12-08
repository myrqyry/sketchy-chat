import { useState, useCallback } from 'react';
import { AppSettings, TriggerRule, BracketPosition } from '../../../types';

const BRACKET_LAYOUTS: { value: string; label: string; brackets: BracketPosition[] }[] = [
  { value: 'left-right', label: 'Left + Right', brackets: ['left', 'right'] },
  { value: 'top-bottom', label: 'Top + Bottom', brackets: ['top', 'bottom'] },
  { value: 'left', label: 'Left Only', brackets: ['left'] },
  { value: 'right', label: 'Right Only', brackets: ['right'] },
  { value: 'top', label: 'Top Only', brackets: ['top'] },
  { value: 'bottom', label: 'Bottom Only', brackets: ['bottom'] },
] as const;

interface UseTriggerRulesReturn {
  newRule: Partial<TriggerRule>;
  setNewRule: React.Dispatch<React.SetStateAction<Partial<TriggerRule>>>;
  addTriggerRule: () => void;
  removeRule: (id: string) => void;
  getBracketLayoutValue: (brackets?: BracketPosition[]) => string;
  bracketLayouts: typeof BRACKET_LAYOUTS;
}

export function useTriggerRules(
  setDraftSettings: React.Dispatch<React.SetStateAction<AppSettings>>,
): UseTriggerRulesReturn {
  const [newRule, setNewRule] = useState<Partial<TriggerRule>>({
    type: 'keyword',
    effect: 'circle',
    pattern: '',
    intensity: 5,
    multiline: true,
    rtl: false,
  });

  const addTriggerRule = useCallback(() => {
    if (!newRule.pattern && newRule.type !== 'role') return;
    const rule: TriggerRule = {
      id: Math.random().toString(36).substring(2, 11),
      type: newRule.type as any,
      pattern: newRule.pattern || 'mod',
      effect: newRule.effect as any,
      intensity: newRule.intensity || 5,
      color: newRule.color?.trim() || undefined,
      brackets: newRule.effect === 'bracket' ? newRule.brackets || ['left', 'right'] : undefined,
      rtl: !!newRule.rtl,
      multiline: newRule.multiline !== false,
    };
    setDraftSettings((s) => ({ ...s, triggerRules: [...s.triggerRules, rule] }));
    setNewRule({ type: 'keyword', effect: 'circle', pattern: '', intensity: 5, multiline: true, rtl: false });
  }, [newRule, setDraftSettings]);

  const removeRule = useCallback(
    (id: string) => {
      setDraftSettings((s) => ({ ...s, triggerRules: s.triggerRules.filter((r) => r.id !== id) }));
    },
    [setDraftSettings],
  );

  const getBracketLayoutValue = useCallback(
    (brackets?: BracketPosition[]) => {
      if (!brackets || brackets.length === 0) return 'left-right';
      const bracketSet = new Set(brackets);
      const match = BRACKET_LAYOUTS.find(
        (layout) => layout.brackets.length === brackets.length && layout.brackets.every((position) => bracketSet.has(position)),
      );
      return match?.value || 'left-right';
    },
    [],
  );

  return {
    newRule,
    setNewRule,
    addTriggerRule,
    removeRule,
    getBracketLayoutValue,
    bracketLayouts: BRACKET_LAYOUTS,
  };
}
