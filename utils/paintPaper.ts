import {luminance} from './sliderColors';

/** Keep the actual provider colors and layers, but composite them over a
 * legible paper tone. Extremal black/white paints bound the text contrast. */
export function resolvePaintPaper(backgroundColor:string){
  return luminance(backgroundColor)<.23
    ? {paper:'#101018',ink:'#ffffff',opacity:.36}
    : {paper:'#fff8f0',ink:'#000000',opacity:.50};
}
