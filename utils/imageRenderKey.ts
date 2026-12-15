import {normalizeEmoteFrameThreshold} from './emoteFramePolicy';
import type { SketchyImageOptions } from './sketchyImage';

/** Only settings that change generated artwork, not its surrounding theme.
 * Keep this shared between request identity and presentation invalidation. */
export function imageRenderKey(options: SketchyImageOptions): string {
  return [
    options.roughness ?? 1.6,
    options.fillWeight ?? 1,
    options.outlineRegions !== false,
    options.bowing ?? 1,
    options.size ?? 32,
    options.strokeWidth ?? 1.2,
    options.boilFrames ?? 1,
    options.optimizeLongEmotes === false ? "full" : normalizeEmoteFrameThreshold(options.emoteFrameThreshold),
    options.boilStrength ?? 1,
    options.vectorStyle ?? 'classic',
    JSON.stringify(options.roughOptions ?? {}),
  ].join('|') + (options.sizeFit==='height'?'|height-fit':'');
}
