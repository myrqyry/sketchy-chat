import {describe,it,expect} from 'vitest';
import {createMotionBudget,bindDecorativeMotion} from './decorativeMotion';

describe('decorative animation budget',()=>{
 it('reduces only decorative speeds after sustained low FPS and restores the original rates',()=>{
  const budget=createMotionBudget();
  let speed=1.4;
  const dispose=budget.add({timeScale(value?:number){if(value!==undefined)speed=value;return speed;}});
  for(let i=0;i<30;i++)budget.sample(40);
  expect(speed).toBeCloseTo(.98);
  for(let i=0;i<30;i++)budget.sample(40);
  expect(speed).toBeCloseTo(.98);
  for(let i=0;i<30;i++)budget.sample(16);
  expect(speed).toBe(1.4);
  for(let i=0;i<30;i++)budget.sample(40);
  dispose();expect(speed).toBe(1.4);
 });
 it('restores rates on cleanup and applies current budget to newly mounted decorations',()=>{
  const budget=createMotionBudget();
  for(let i=0;i<20;i++)budget.sample(40);
  let speed=2;
  budget.add({timeScale(value?:number){if(value!==undefined)speed=value;return speed;}});
  expect(speed).toBeCloseTo(1.4);
  budget.reset();expect(speed).toBe(2);
 });
 it('pauses decorative motion offscreen without changing a message clock',()=>{
  let paused=false, reset=0, cb=(v:boolean)=>{void v;};
  const dispose=bindDecorativeMotion({pause(){paused=true;},resume(){paused=false;},staticPose(){reset++;}},listener=>{cb=listener;return ()=>{};});
  expect(paused).toBe(true);
  cb(true);expect(paused).toBe(false);
  cb(false);expect(paused).toBe(true);
  dispose();expect(paused).toBe(true);expect(reset).toBeGreaterThan(0);
 });
});
