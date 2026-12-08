export const DEFAULT_EMOTE_FRAME_THRESHOLD=60;
export const MIN_EMOTE_FRAME_THRESHOLD=16;
export const MAX_EMOTE_FRAME_THRESHOLD=240;

export function normalizeEmoteFrameThreshold(value:unknown):number {
  return typeof value==='number' && Number.isFinite(value)
    ? Math.max(MIN_EMOTE_FRAME_THRESHOLD,Math.min(MAX_EMOTE_FRAME_THRESHOLD,Math.round(value)))
    : DEFAULT_EMOTE_FRAME_THRESHOLD;
}
