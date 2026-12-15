import {describe,expect,it} from 'vitest';
import {resolvePaintPaper} from './paintPaper';
import {relativeContrast} from './sliderColors';
describe('painted paper contrast',()=>{
 it.each(['#111827','#eff6ff','#ac946b'])('keeps the main text legible across all paint pigments on %s',background=>{
  const {paper,ink,opacity}=resolvePaintPaper(background);
  for(const value of [0,255]){
   const blended='#'+[1,3,5].map(i=>Math.round(parseInt(paper.slice(i,i+2),16)*(1-opacity)+value*opacity).toString(16).padStart(2,'0')).join('');
   expect(relativeContrast(ink,blended)).toBeGreaterThanOrEqual(4.5);
  }
 });
});
