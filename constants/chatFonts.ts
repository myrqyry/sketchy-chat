/**
 * Available hand-drawn Google Fonts for chat message rendering.
 *
 * Loaded in index.html and selectable via settings → BasicTab.
 * Kept in a shared constant so the dropdown and the randomization
 * logic in ChatMessageItem stay in sync.
 */
export const CHAT_FONTS = [
  { id: 'Mansalva', label: 'Mansalva' },
  { id: 'Indie Flower', label: 'Indie Flower' },
  { id: 'Reenie Beanie', label: 'Reenie Beanie' },
  { id: 'Annie Use Your Telescope', label: 'Annie Use Your Telescope' },
  { id: 'Fuzzy Bubbles', label: 'Fuzzy Bubbles' },
  { id: 'Just Me Again Down Here', label: 'Just Me Again Down Here' },
  { id: 'Lacquer', label: 'Lacquer' },
  { id: 'Waiting for the Sunrise', label: 'Waiting for the Sunrise' },
] as const;

/** Retired choices are migrated on load/preset apply; keep Random supported. */
export const normalizeChatFont = (value: string | undefined): string => {
  if (value === 'random') return 'random';
  return CHAT_FONTS.find(font => font.id === value)?.id ?? CHAT_FONTS[0].id;
};
