import {describe,expect,it} from 'vitest';
import {readableInk,messageLineHeight} from './readability';
import {relativeContrast} from './sliderColors';
describe('readable overlay ink',()=>{
 it.each([['#ffffff','#ffffff'],['#000000','#000000'],['#777777','#888888'],['#ffff00','#fff6e2']])('corrects low contrast %s on %s',(ink,paper)=>{
  expect(relativeContrast(readableInk(ink,paper),paper)).toBeGreaterThanOrEqual(4.5);
 });
 it('preserves already readable provider colors',()=>{
  expect(readableInk('#004488','#ffffff')).toBe('#004488');
 });
 it('retains compact default line height without crushing large letters',()=>{
  expect(messageLineHeight(14)).toBeCloseTo(16.8);
  expect(messageLineHeight(42)).toBeGreaterThanOrEqual(46.2);
 });
});
