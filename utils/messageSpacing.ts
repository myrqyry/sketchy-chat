import type { ChatMode } from '../types';

/** Whole CSS pixel gaps for the overlay; preserves the legacy mode proportions. */
export function resolveMessageSpacing(mode: ChatMode, requested: number): number {
  const base = Number.isFinite(requested) ? Math.max(0, Math.min(48, Math.round(requested))) : 16;
  return Math.round(base * (mode === 'horizontal' ? 1.5 : mode === 'flow' ? 0.6 : 1));
}
