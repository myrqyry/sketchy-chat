export type ImageSizeFit = 'contain' | 'height';

/** Emotes use a common vertical size; badges and bounded previews contain
 * both axes. Retain aspect ratio even when the width budget takes priority. */
export function fitSketchyDimensions(width:number,height:number,size:number,fit:ImageSizeFit='contain') {
  if (!(Number.isFinite(width) && Number.isFinite(height) && width>0 && height>0)) return {width:size,height:size};
  const scale=Math.min(size/height,(fit==='height'?512:size)/width);
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}

// Source detail and presentation dimensions are separate. Retain useful
// original samples up to a small bounded budget, rather than tracing a
// display-sized thumbnail. Keep the existing minimum and large/wide policy.
export function fitRasterTraceDimensions(sourceWidth:number,sourceHeight:number,size:number,fit:ImageSizeFit='contain'){
  const {width,height}=fitSketchyDimensions(sourceWidth,sourceHeight,size,fit);
  const longest=Math.max(width,height);
  const baseline=Math.max(1,48/Math.min(width,height));
  const sourceDetail=Math.min(96,Math.max(sourceWidth,sourceHeight))/longest;
  const scale=Math.min(512/longest,Math.max(baseline,sourceDetail));
  return {width,height,traceWidth:Math.max(1,Math.min(512,Math.ceil(width*scale))),traceHeight:Math.max(1,Math.min(512,Math.ceil(height*scale)))};
}

/** Decode without a premature display-size downsample. Never enlarge at
 * this stage; the common raster preparation owns interpolation. */
export function fitAnimationSourceDimensions(width:number,height:number,size:number,fit:ImageSizeFit='contain'){
  const {traceWidth,traceHeight}=fitRasterTraceDimensions(width,height,size,fit);
  return width<=traceWidth&&height<=traceHeight?{width,height}:{width:traceWidth,height:traceHeight};
}
