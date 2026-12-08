/**
 * Consistent, readable hand-drawn slider colors for both dark and light
 * settings surfaces. Do not reuse theme stroke as track, fill, AND thumb.
 */
const rgb=(hex:string):[number,number,number]=>{
  const cleaned=hex.match(/^#([a-f\d]{6})$/i)?.[1];
  if(!cleaned)return [30,30,46];
  return [0,2,4].map(start=>parseInt(cleaned.slice(start,start+2),16)) as [number,number,number];
};
const linear=(value:number)=>{const v=value/255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;};
export const luminance=(hex:string)=>{
  const [r,g,b]=rgb(hex);
  return linear(r)*0.2126+linear(g)*0.7152+linear(b)*0.0722;
};
export const relativeContrast=(a:string,b:string)=>{
  const first=luminance(a),second=luminance(b);
  return (Math.max(first,second)+0.05)/(Math.min(first,second)+0.05);
};
export interface SliderPalette {
  track:string;
  progress:string;
  thumb:string;
  thumbBorder:string;
}
export const getSliderPalette=(backgroundColor:string,accentColor?:string):SliderPalette=>{
  const dark = luminance(backgroundColor)<0.23;
  const fallback:SliderPalette = dark
    ? {track:'#c4cce0',progress:'#2ba574',thumb:'#fff6e4',thumbBorder:'#192231'}
    : {track:'#62676e',progress:'#184a79',thumb:'#a44f30',thumbBorder:'#fff9f1'};
  // Use the active theme accent if readable, but don't sacrifice the clear
  // track/progress distinction that the original sliders were missing.
  const accentTrack = dark ? '#f0f2f8' : '#62676e';
  if(accentColor && /^#[a-f\d]{6}$/i.test(accentColor) &&
    relativeContrast(accentColor,backgroundColor)>=3 &&
    relativeContrast(accentTrack,backgroundColor)>=3 &&
    relativeContrast(accentColor,accentTrack)>=1.5)
    return {...fallback,track:accentTrack,progress:accentColor};
  return fallback;
};
