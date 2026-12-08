/**
 * Rough.js accepts a numeric dash sequence for filled strokes. An empty sequence
 * restores its default. Invalid intermediate typing must not enter saved settings.
 */
export function parseFillDashPattern(text: string): number[] | null {
  if (!text.trim()) return [];
  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 12 || parts.length % 2 !== 0) return null;
  const values = parts.map(Number);
  if (values.some(value => !Number.isFinite(value) || value <= 0 || value > 50)) return null;
  return values;
}
