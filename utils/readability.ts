import {relativeContrast} from './sliderColors';
const hex = (value:string) => /^#[0-9a-f]{6}$/i.test(value);

/** Keep the authored ink when legible; move only as far toward the
 * contrasting neutral as needed. Unknown CSS colors remain authored. */
export function readableInk(ink:string,paper:string):string {
  if(!hex(paper))return ink;
  if(hex(ink)&&relativeContrast(ink,paper)>=4.5)return ink;
  const neutral=relativeContrast('#000000',paper)>=relativeContrast('#ffffff',paper)?'#000000':'#ffffff';
  if(!hex(ink))return neutral;
  const channels=(color:string)=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const from=channels(ink),to=channels(neutral);
  for(let i=1;i<=20;i++){
    const candidate='#'+from.map((v,j)=>Math.round(v+(to[j]-v)*i/20).toString(16).padStart(2,'0')).join('');
    if(relativeContrast(candidate,paper)>=4.5)return candidate;
  }
  return neutral;
}

/** Compact at ordinary sizes; large handwritten glyphs need full line boxes. */
export const messageLineHeight=(fontPx:number)=>Math.max(fontPx*1.1,Math.min(fontPx*1.2,fontPx*.65+8));
