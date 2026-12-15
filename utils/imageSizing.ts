export type ImageSizeFit = 'contain' | 'height';

/** Emotes use a common vertical size; badges and bounded previews contain
 * both axes. Retain aspect ratio even when the width budget takes priority. */
export function fitSketchyDimensions(width:number,height:number,size:number,fit:ImageSizeFit='contain') {
  if (!(Number.isFinite(width) && Number.isFinite(height) && width>0 && height>0)) return {width:size,height:size};
  const scale=Math.min(size/height,(fit==='height'?512:size)/width);
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
