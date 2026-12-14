import type { ChatMode } from '../types';

/** Whole CSS pixel gaps for the overlay; preserves the legacy mode proportions. */
export function resolveMessageSpacing(mode: ChatMode, requested: number): number {
  const base = Number.isFinite(requested) ? Math.max(0, Math.min(48, Math.round(requested))) : 16;
  return Math.round(base * (mode === 'horizontal' ? 1.5 : mode === 'flow' ? 0.6 : 1));
}

/** Artwork has an invisible gutter inside its SVG box, beyond the CSS gap.
 * Tight settings contract that gutter, but keep the normal shape padding
 * at the default spacing and above. Content insets still follow the shape. */
export function resolveMessageArtworkPadding(normalPadding: number, spacing = 16): number {
  const ratio = Math.min(1, resolveMessageSpacing('vertical', spacing) / 16);
  const minimum = Math.min(2, normalPadding);
  return minimum + (normalPadding - minimum) * ratio;
}
