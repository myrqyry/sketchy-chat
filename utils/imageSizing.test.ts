import {describe,expect,it} from 'vitest';
import {fitRasterTraceDimensions,fitAnimationSourceDimensions} from './imageSizing';
describe('source detail versus display size',()=>{
 it('retains 96px detail for high resolution source without changing display size',()=>{
  expect(fitRasterTraceDimensions(112,112,36,'height')).toEqual({width:36,height:36,traceWidth:96,traceHeight:96});
  expect(fitAnimationSourceDimensions(112,112,36,'height')).toEqual({width:96,height:96});
 });
 it('does not manufacture resolution beyond the old minimum for smaller sources',()=>{
  expect(fitRasterTraceDimensions(32,32,36,'height')).toEqual({width:36,height:36,traceWidth:48,traceHeight:48});
  expect(fitAnimationSourceDimensions(32,32,36,'height')).toEqual({width:32,height:32});
 });
 it('preserves wide source geometry and bounds',()=>{
  expect(fitRasterTraceDimensions(120,40,36,'height')).toEqual({width:108,height:36,traceWidth:144,traceHeight:48});
  expect(fitAnimationSourceDimensions(120,40,36,'height')).toEqual({width:120,height:40});
  expect(fitRasterTraceDimensions(512,512,36,'height').traceWidth).toBe(96);
  expect(fitRasterTraceDimensions(1000,10,36,'height').traceWidth).toBe(512);
 });
});
