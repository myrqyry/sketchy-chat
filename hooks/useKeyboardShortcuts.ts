import { useEffect, useRef } from 'react';

type ShortcutMap = Record<string, () => void>;

export const useKeyboardShortcuts = (shortcuts: ShortcutMap, enabled = true) => {
  const shortcutsRef = useRef(shortcuts);

  useEffect(() => {
    shortcutsRef.current = shortcuts;
  }, [shortcuts]);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      // Don't fire shortcuts when typing in form inputs
      const target = e.target as HTMLElement;
      const tag = target?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if ((target).isContentEditable) return;

      const key = [
        (e.ctrlKey || e.metaKey) && 'ctrl',
        e.altKey && 'alt',
        e.shiftKey && 'shift',
        e.key.toLowerCase()
      ].filter(Boolean).join('+');

      const shortcut = shortcutsRef.current[key];
      if (shortcut) {
        e.preventDefault();
        shortcut();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => { window.removeEventListener('keydown', handleKeyPress); };
  }, [enabled]);
};
