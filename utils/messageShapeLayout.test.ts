import { describe, expect, it } from 'vitest';
import { getShapeContentInset, type MessageShape } from '../types';
import { buildArcMessagePath, buildGemMessagePath, buildEllipseMessagePath, buildCloudMessagePath } from './messageShapeGeometry';

const shapes:MessageShape[]=['ellipse','diamond','cloud','arc'];
const base:Record<string,number>={ellipse:16,diamond:24,cloud:20,arc:18};

describe('message shapes grow around readable content',()=>{
 it.each(shapes)('%s never narrows an ordinary 440px message to a vertical text strip',shape=>{
   const short=getShapeContentInset(shape,440,90,base[shape]);
   const long=getShapeContentInset(shape,440,950,base[shape]);
   expect(440-short.px*2).toBeGreaterThan(200);
   expect(440-long.px*2).toBeGreaterThan(200);
   expect(Math.abs(long.px-short.px)).toBeLessThan(1);
 });
 it.each(shapes)('%s reserves some readable width on narrow layouts',shape=>{
   const inset=getShapeContentInset(shape,160,300,base[shape]);
   expect(160-inset.px*2).toBeGreaterThanOrEqual(70);
 });
 it('uses closed, content-surrounding paths instead of a 270-degree pie slice or pure diamond',()=>{
   for(const build of [buildArcMessagePath,buildGemMessagePath,buildEllipseMessagePath,buildCloudMessagePath]){
     const path=build(6,6,380,160);
     expect(path.startsWith('M ')).toBe(true);
     expect(path.trimEnd().endsWith('Z')).toBe(true);
     expect(path).toMatch(/[CQ]/);
   }
 });
});
