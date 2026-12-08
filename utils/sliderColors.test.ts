import {describe,expect,it} from 'vitest';
import {getSliderPalette,relativeContrast} from './sliderColors';

describe('high-contrast slider rendering colors',()=>{
 it.each(['#1e1e2e','#080b12','#282130','#f9f6ef','#ded6c8','#ffffff'])('has distinct visible segments on %s',backgroundColor=>{
   const palette=getSliderPalette(backgroundColor);
   expect(relativeContrast(palette.track,backgroundColor)).toBeGreaterThanOrEqual(3);
   expect(relativeContrast(palette.progress,backgroundColor)).toBeGreaterThanOrEqual(4);
   expect(relativeContrast(palette.progress,palette.track)).toBeGreaterThanOrEqual(1.5);
   expect(relativeContrast(palette.thumb,backgroundColor)).toBeGreaterThanOrEqual(3);
   expect(relativeContrast(palette.thumb,palette.progress)).toBeGreaterThanOrEqual(1.5);
   expect(relativeContrast(palette.thumbBorder,palette.thumb)).toBeGreaterThanOrEqual(4);
 });
});
