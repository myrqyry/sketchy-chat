import React from 'react';
import {render,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {settingsSpy,requireSettingsUpdater,stubSettingsResizeObserver} from '../../test/settingsMocks';
import {DEFAULT_SETTINGS} from './constants';
import {SketchTab} from './SketchTab';
import {BasicTab} from './BasicTab';
import {AnimationTab} from './AnimationTab';
import {TriggersTab} from './TriggersTab';
import {PremiumControls} from './PremiumControls';
import {ImageRoughOptions} from './ImageRoughOptions';
import {getPresetRoughSettings} from '../../vendor/svg-roughifier/src/roughSettings';
import type {AppSettings,FillStyle} from '../../types';
vi.mock('../ScribbleBox',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
const props={customDashInput:'',ensureCustomStrokeDash:(v:number[])=>v,parseDashPattern:vi.fn(),updateCustomStrokeDashValue:vi.fn(),addCustomStrokeDashValue:vi.fn(),removeCustomStrokeDashValue:vi.fn(),handlePresetChange:vi.fn()};
describe('contextual controls',()=>{
 it('reveals the appropriate fill controls without rewriting saved values',()=>{
  stubSettingsResizeObserver();
  const state={...DEFAULT_SETTINGS,shadowEnabled:false,doodleEnabled:false,hachureGap:9,fillLineDash:[4,2],strokeDashPreset:'solid' as const};
  const setSettings=settingsSpy();
  const view=render(<SketchTab {...props} settings={{...state,fillStyle:'solid'}} setSettings={setSettings}/>);
  const slider=(name:RegExp)=>view.queryByRole('slider',{name});
  expect(slider(/^Fill Weight/)).toBeNull();
  expect(slider(/^Hachure Gap/)).toBeNull();
  expect(view.queryByLabelText('Fill Dash Pattern')).toBeNull();
  expect(slider(/^Stroke Line Dash Offset/)).toBeNull();
  for(const style of ['hachure','cross-hatch','zigzag','dashed','zigzag-line','dots'] as FillStyle[]){
   view.rerender(<SketchTab {...props} settings={{...state,fillStyle:style}} setSettings={setSettings}/>);
   expect(slider(/^Hachure Gap/)?.getAttribute('aria-valuenow')).toBe('9');
   expect(Boolean(slider(/^Hachure Angle/))).toBe(style!=='dots');
   expect(Boolean(slider(/^Dash Gap/))).toBe(style==='dashed');
   expect(Boolean(slider(/^Zigzag Offset/))).toBe(style==='zigzag-line');
   expect(view.queryByLabelText('Fill Dash Pattern')).not.toBeNull();
  }
  expect(setSettings).not.toHaveBeenCalled();
 });
 it('retains custom stroke dashes when a built-in stroke pattern is selected',()=>{
  stubSettingsResizeObserver();
  const state={...DEFAULT_SETTINGS,strokeDashPreset:'custom' as const,customStrokeDash:[11,3,2,3]};
  const setSettings=settingsSpy();
  const view=render(<SketchTab {...props} settings={state} setSettings={setSettings}/>);
  fireEvent.click(view.getByRole('button',{name:'Stroke dash Solid'}));
  const solid=requireSettingsUpdater(setSettings.mock.lastCall?.[0])(state);
  expect(solid.customStrokeDash).toEqual(state.customStrokeDash);
  view.rerender(<SketchTab {...props} settings={solid} setSettings={setSettings}/>);
  fireEvent.click(view.getByRole('button',{name:'Stroke dash Custom'}));
  const restored=requireSettingsUpdater(setSettings.mock.lastCall?.[0])(solid);
  expect(restored.strokeDashPreset).toBe('custom');
  expect(restored.customStrokeDash).toEqual(state.customStrokeDash);
 });
 it('filters media ink by the selected fill without resetting the other fields',()=>{
  stubSettingsResizeObserver();
  const value={...getPresetRoughSettings(),hachureGap:7,dashGap:6};
  const onChange=vi.fn();
  const view=render(<ImageRoughOptions kind="emote" value={{...value,fillStyle:'solid'}} onChange={onChange}/>);
  const field=(key:string)=>view.container.querySelector('[data-rough-key="'+key+'"]');
  expect(field('fillWeight')).not.toBeNull(); // zero is the outlines-only switch
  expect(field('hachureGap')).toBeNull();expect(field('dashGap')).toBeNull();
  view.rerender(<ImageRoughOptions kind="emote" value={{...value,fillStyle:'dots'}} onChange={onChange}/>);
  expect(field('hachureGap')).not.toBeNull();expect(field('hachureAngle')).toBeNull();
  view.rerender(<ImageRoughOptions kind="emote" value={{...value,fillStyle:'dashed'}} onChange={onChange}/>);
  expect(field('dashGap')?.querySelector('input')?.value).toBe('6');
  expect(field('zigzagOffset')).toBeNull();expect(onChange).not.toHaveBeenCalled();
  view.rerender(<ImageRoughOptions kind="emote" value={{...value,fillStyle:'dashed',fillWeight:0}} onChange={onChange}/>);
  expect(field('fillWeight')).not.toBeNull();expect(field('fillStyle')).toBeNull();expect(field('dashGap')).toBeNull();
 });
 it('hides mode-owned and disabled decoration controls',()=>{
  stubSettingsResizeObserver();
  const settings:AppSettings={...DEFAULT_SETTINGS,chatMode:'danmaku',sketchyEmotes:false,sketchyBadges:false,doodleEnabled:true,alertDoodle:'none'};
  const view=render(<BasicTab settings={settings} setSettings={settingsSpy()} connected={false}/>);
  expect(view.queryByRole('slider',{name:/^Exit Edge Fade/})).toBeNull();
  expect(view.queryByText('Noto Vector Ink')).toBeNull();
  expect(view.getByRole('slider',{name:'Emote size'})).not.toBeNull();
  expect(view.getByRole('slider',{name:'Badge size'})).not.toBeNull();
  expect(view.queryByText('Optimize long animations')).toBeNull();
  expect(view.queryByRole('slider',{name:/^Doodle Density/})).toBeNull();
  view.rerender(<BasicTab settings={{...settings,chatMode:'bubble'}} setSettings={settingsSpy()} connected={false}/>);
  expect(view.queryByText('Speech Tail')).toBeNull();
 });
 it('shows premium timing only for a cycle or multiple morph shapes',()=>{
  stubSettingsResizeObserver();
  const value={fill:{type:'gradient' as const,colors:['#ffffff','#000000'],speed:2},borderMorph:{shapes:['rectangle' as const],interval:3}};
  const view=render(<PremiumControls value={value} onChange={vi.fn()}/>);
  expect(view.queryByRole('slider',{name:/^Speed:/})).toBeNull();
  expect(view.queryByRole('slider',{name:/^Interval:/})).toBeNull();
  view.rerender(<PremiumControls value={{...value,fill:{...value.fill,type:'cycle'},borderMorph:{...value.borderMorph,shapes:['rectangle','ellipse']}}} onChange={vi.fn()}/>);
  expect(view.getByRole('slider',{name:/^Speed:/}).getAttribute('aria-valuenow')).toBe('2');
  expect(view.getByRole('slider',{name:/^Interval:/}).getAttribute('aria-valuenow')).toBe('3');
 });
 it('keeps every potential random-fill parameter available',()=>{
  stubSettingsResizeObserver();
  const view=render(<SketchTab {...props} settings={{...DEFAULT_SETTINGS,fillStyle:'random',shadowEnabled:true}} setSettings={settingsSpy()}/>);
  expect(view.getByRole('slider',{name:/^Dash Gap/})).not.toBeNull();
  expect(view.getByRole('slider',{name:/^Zigzag Offset/})).not.toBeNull();
 });
 it('hides irrelevant trigger rule fields and preserves bracket selection when changing effects',()=>{
  stubSettingsResizeObserver();
  const setNewRule=vi.fn();
  const state={...DEFAULT_SETTINGS,autoHighlightUsers:false,autoHighlightEmotes:false,autoHighlightNumbers:true,autoHighlightKeywords:true};
  const props={settings:state,setSettings:settingsSpy(),setNewRule,addTriggerRule:vi.fn(),removeRule:vi.fn(),getBracketLayoutValue:()=> 'top-bottom',bracketLayouts:[{value:'top-bottom',label:'Top + Bottom',brackets:['top','bottom'] as ('top'|'bottom')[]}]};
  const rule={type:'role' as const,effect:'circle' as const,pattern:'mod',brackets:['top','bottom'] as ('top'|'bottom')[],color:'#ff0000'};
  const view=render(<TriggersTab {...props} newRule={rule}/>);
  expect(view.queryByText('Annotation Style')).toBeNull();
  expect(view.queryByText('Intensity')).toBeNull();
  expect(view.queryByText('Custom Color')).toBeNull();
  expect(view.queryByText('Right-to-left reveal')).toBeNull();
  view.rerender(<TriggersTab {...props} newRule={{...rule,effect:'bracket'}}/>);
  expect(view.getByText('Bracket Layout')).not.toBeNull();
  expect(view.getByText('Intensity')).not.toBeNull();
  fireEvent.click(view.container.querySelector('#visual-effect')!);
  fireEvent.click(view.getByRole('option',{name:/Circle/}));
  const updater=setNewRule.mock.lastCall?.[0] as (prev:typeof rule)=>typeof rule;
  expect(updater(rule).brackets).toEqual(['top','bottom']);
 });
 it('does not advertise unimplemented premium controls or timing for absent particles',()=>{
  stubSettingsResizeObserver();
  const view=render(<PremiumControls value={{particles:{shapes:[],density:5,speed:1},doodles:{style:'stars',density:4,animated:true},entry:{preset:'stamp',duration:1}}} onChange={vi.fn()}/>);
  expect(view.queryByRole('checkbox',{name:'Doodles'})).toBeNull();
  expect(view.queryByRole('checkbox',{name:'Entry Animation'})).toBeNull();
  expect(view.queryByRole('slider',{name:/^Speed:/})).toBeNull();
  expect(view.queryByRole('slider',{name:/^Density:/})).toBeNull();
 });
 it('keeps independent motion settings accessible but hides inactive boil and moderation settings',()=>{
  stubSettingsResizeObserver();
  const view=render(<AnimationTab settings={{...DEFAULT_SETTINGS,animateScribble:false}} setSettings={settingsSpy()}/>);
  expect(view.queryByText('Deleted Messages')).toBeNull();
  expect(view.queryByRole('slider',{name:/^Ink Boil Intensity/})).toBeNull();
  expect(view.queryByRole('slider',{name:'Animation Speed'})).not.toBeNull();
  expect(view.queryByRole('slider',{name:/^Line Variation/})).not.toBeNull();
  view.rerender(<AnimationTab settings={{...DEFAULT_SETTINGS,animateScribble:true,boilIntensity:0}} setSettings={settingsSpy()}/>);
  expect(view.queryByRole('slider',{name:/^Per-Message Variation/})).toBeNull();
 });
});
