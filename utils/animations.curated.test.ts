import {beforeAll,describe,it,expect,vi} from 'vitest';
import gsap from 'gsap';

beforeAll(async()=>{
  vi.stubGlobal('matchMedia',()=>({matches:false,media:'',onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return false;}}));
  await import('./animations');
});
import type {AnimationPreset,ExitAnimation} from '../types';

const varsFor=(...args: ['entry', AnimationPreset] | ['exit', ExitAnimation])=>{
  const [kind, preset] = args;
  const node=document.createElement('div');
  node.innerHTML='<div class="message-content"><span>hello</span><span>world</span></div>';
  document.body.append(node);
  if (!gsap.effects.sketchyEntry || !gsap.effects.sketchyExit) throw new Error('Sketchy effects not registered');
  const tl=kind==='entry'
    ? gsap.effects.sketchyEntry(node,{preset,speed:1,themeColor:'#6750a4',messageId:'m1'})
    : gsap.effects.sketchyExit(node,{preset,speed:1,themeColor:'#6750a4',messageId:'m1'});
  const vars=tl.getChildren(true,true,true).map(child=>child.vars);
  tl.kill();node.remove();
  return vars;
};
const serialized=(vars:any[])=>JSON.stringify(vars.map((v:any)=>{
  const pick=(source:any)=>source&&Object.fromEntries(['x','y','scale','scaleX','scaleY','rotation','rotationX','rotationY','skewX','skewY','clipPath','filter','ease','autoAlpha'].flatMap(key=>source[key]===undefined?[]:[[key,source[key]]]))
  return {...pick(v),startAt:pick(v.startAt)};
}));

describe('curated paper motion mechanics',()=>{
  it.each(['paper-slide','stamp','wobble','drop','fold'] as AnimationPreset[])('%s stays 2D and material rather than digital/3D',(preset)=>{
    const text=serialized(varsFor('entry',preset));
    expect(text).not.toMatch(/rotationX|rotationY|transformPerspective|blur\(|brightness\(|elastic\.|bounce\./);
  });

  it('paper slide is led by horizontal placement rather than opacity',()=>{
    const text=serialized(varsFor('entry','paper-slide'));
    expect(text).toMatch(/"x":-/);
    expect(text).toMatch(/"rotation":-/);
  });

  it('stamp uses restrained scale compression rather than a zero-scale pop',()=>{
    const text=serialized(varsFor('entry','stamp'));
    expect(text).toMatch(/"scale":1\.1/);
    expect(text).not.toMatch(/"scale":0([,}])/);
  });

  it.each(['fade','slide','crumple','wipe','float'] as ExitAnimation[])('%s avoids digital filters and extreme spin',(preset)=>{
    const text=serialized(varsFor('exit',preset));
    expect(text).not.toMatch(/blur\(|brightness\(|sepia\(|saturate\(|rotation":(?:1[0-9]{2}|[2-9][0-9]{2})/);
  });
});
