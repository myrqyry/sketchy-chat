import { settingsSpy, requireSettingsUpdater, stubSettingsResizeObserver } from '../../test/settingsMocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BasicTab } from './BasicTab';
import { PresetManager } from './PresetManager';
import { loadSettings, saveSettings } from '../../utils/settingsStorage';
import { DEFAULT_SETTINGS } from './constants';

describe('Emote roughness settings', () => {
  afterEach(()=>{vi.unstubAllGlobals();localStorage.clear();});
  it('defaults to optimizing long emotes and persists the user threshold and disabled state',()=>{
    expect(DEFAULT_SETTINGS).toMatchObject({optimizeLongEmotes:true,emoteFrameThreshold:60});
    localStorage.setItem('scribble-settings-v2',JSON.stringify({channel:'legacy'}));
    expect(loadSettings(DEFAULT_SETTINGS)).toMatchObject({optimizeLongEmotes:true,emoteFrameThreshold:60});
    saveSettings({...DEFAULT_SETTINGS,optimizeLongEmotes:false,emoteFrameThreshold:120});
    expect(loadSettings(DEFAULT_SETTINGS)).toMatchObject({optimizeLongEmotes:false,emoteFrameThreshold:120});
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const view=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:true}} setSettings={setSettings} connected={false}/>);
    fireEvent.click(view.getByRole('checkbox',{name:'Optimize long animations'}));
    expect(requireSettingsUpdater(setSettings.mock.lastCall?.[0])(DEFAULT_SETTINGS).optimizeLongEmotes).toBe(false);
    fireEvent.keyDown(view.getByRole('slider',{name:'Frame count threshold'}),{key:'ArrowRight'});
    expect(requireSettingsUpdater(setSettings.mock.lastCall?.[0])(DEFAULT_SETTINGS).emoteFrameThreshold).toBe(64);
  });

  it('persists roughness and supplies a default for older saved settings and presets', () => {
    const saved={...DEFAULT_SETTINGS,emoteRoughness:3.9};
    saveSettings(saved);
    expect(loadSettings(DEFAULT_SETTINGS).emoteRoughness).toBe(3.9);
    localStorage.setItem('scribble-settings-v2',JSON.stringify({channel:'old',roughness:4}));
    const restored=loadSettings(DEFAULT_SETTINGS);
    expect(restored.roughness).toBe(4);
    expect(restored.emoteRoughness).toBe(2.7);

    stubSettingsResizeObserver();
    localStorage.setItem('sketchy-chat-presets:v1',JSON.stringify([{
      id:'old-preset',name:'Legacy',createdAt:1,settings:{channel:'older',roughness:3},
    }]));
    const onLoad=vi.fn();
    const view=render(<PresetManager settings={DEFAULT_SETTINGS} onLoad={onLoad}/>);
    fireEvent.click(view.getByText('Legacy'));
    expect(onLoad).toHaveBeenCalledWith(expect.objectContaining({
      channel:'older',roughness:3,emoteRoughness:2.7,
    }));
  });

  it('keeps emote and badge fill weights independent and persisted', () => {
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const view=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true}}
      setSettings={setSettings} connected={false}/>);
    const emote=view.getByRole('slider',{name:'Fill weight'});
    fireEvent.keyDown(emote,{key:'ArrowRight'});
    let update=requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    let next=update(DEFAULT_SETTINGS);
    expect(next.emoteFillWeight).toBeCloseTo(DEFAULT_SETTINGS.emoteFillWeight+0.1);
    expect(next.badgeFillWeight).toBe(DEFAULT_SETTINGS.badgeFillWeight);
    expect(next.fillWeight).toBe(DEFAULT_SETTINGS.fillWeight);

    fireEvent.click(view.getByRole('button',{name:'Edit badges'}));
    setSettings.mockClear();
    fireEvent.keyDown(view.getByRole('slider',{name:'Fill weight'}),{key:'ArrowRight'});
    update=requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    next=update(DEFAULT_SETTINGS);
    expect(next.badgeFillWeight).toBeCloseTo(DEFAULT_SETTINGS.badgeFillWeight+0.1);
    expect(next.emoteFillWeight).toBe(DEFAULT_SETTINGS.emoteFillWeight);
    expect(next.fillWeight).toBe(DEFAULT_SETTINGS.fillWeight);

    saveSettings({...DEFAULT_SETTINGS,emoteFillWeight:2.4,badgeFillWeight:0.7});
    expect(loadSettings(DEFAULT_SETTINGS)).toMatchObject({emoteFillWeight:2.4,badgeFillWeight:0.7});
    localStorage.clear();
    const old=loadSettings(DEFAULT_SETTINGS);
    expect(old.emoteFillWeight).toBe(DEFAULT_SETTINGS.emoteFillWeight);
    expect(old.badgeFillWeight).toBe(DEFAULT_SETTINGS.badgeFillWeight);
    localStorage.setItem('scribble-settings-v2',JSON.stringify({
      ...DEFAULT_SETTINGS,fillWeight:2.3,emoteFillWeight:undefined,badgeFillWeight:undefined,
    }));
    expect(loadSettings(DEFAULT_SETTINGS)).toMatchObject({
      fillWeight:2.3,emoteFillWeight:2.3,badgeFillWeight:2.3,
    });
  });

  it('edits emote roughness without changing global message roughness', () => {
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const {container}=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:true}} setSettings={setSettings} connected={false}/>);
    const slider=container.querySelector('[role="slider"][aria-label="Roughness"]');
    expect(slider).not.toBeNull();
    expect(slider?.getAttribute('aria-valuenow')).toBe(String(DEFAULT_SETTINGS.emoteRoughness));
    if(slider)fireEvent.keyDown(slider,{key:'ArrowRight'});
    const update=requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    const next=update(DEFAULT_SETTINGS);
    expect(next.emoteRoughness).toBeCloseTo(DEFAULT_SETTINGS.emoteRoughness+0.1);
    expect(next.roughness).toBe(DEFAULT_SETTINGS.roughness);
  });

});

describe('Live Noto vector style setting', () => {
  afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });
  it('defaults legacy settings/presets to Noto and persists a return to Classic', () => {
    expect(DEFAULT_SETTINGS.imageVectorStyle).toBe('noto');
    localStorage.setItem('scribble-settings-v2', JSON.stringify({channel:'legacy'}));
    expect(loadSettings(DEFAULT_SETTINGS).imageVectorStyle).toBe('noto');
    saveSettings({...DEFAULT_SETTINGS,imageVectorStyle:'classic'});
    expect(loadSettings(DEFAULT_SETTINGS).imageVectorStyle).toBe('classic');
  });
  it('exposes the real live-image toggle without altering message roughness', () => {
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const {getByText}=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:true}} setSettings={setSettings} connected={false}/>);
    const label=getByText('Noto Vector Ink');
    fireEvent.click(label);
    const update=requireSettingsUpdater(setSettings.mock.calls.at(-1)?.[0]);
    expect(typeof update).toBe('function');
    const next=update(DEFAULT_SETTINGS);
    expect(next.imageVectorStyle).toBe('classic');
    expect(next.roughness).toBe(DEFAULT_SETTINGS.roughness);
  });
});

describe('full Noto rough options in live emotes', () => {
  it('retains the original 14 extra Noto controls alongside existing emote/badge sliders', () => {
    expect(DEFAULT_SETTINGS.imageRoughOptions).toMatchObject({
      bowing:3, hachureGap:1.5, hachureAngle:-41, curveStepCount:20, curveFitting:.55,
      simplification:0, disableMultiStroke:false, disableMultiStrokeFill:false,
      fillStyle:'hachure', preserveVertices:true, seed:42, dashOffset:3, dashGap:3.5, zigzagOffset:5,
    });
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const view=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:true}} setSettings={setSettings} connected={false}/>);
    const input=view.getAllByLabelText('Hachure gap')[0];
    fireEvent.change(input, {target:{value:'7'}});
    const update=requireSettingsUpdater(setSettings.mock.calls.at(-1)?.[0]);
    expect(update).toEqual(expect.any(Function));
    const next=update(DEFAULT_SETTINGS);
    expect(next.imageRoughOptions.hachureGap).toBe(7);
    expect(next.emoteRoughness).toBe(DEFAULT_SETTINGS.emoteRoughness);
    expect(next.emoteFillWeight).toBe(DEFAULT_SETTINGS.emoteFillWeight);
    expect(next.roughness).toBe(DEFAULT_SETTINGS.roughness);
  });
  it('persists valid advanced rough options and rejects corrupt nested saved options', () => {
    saveSettings({...DEFAULT_SETTINGS,imageRoughOptions:{...DEFAULT_SETTINGS.imageRoughOptions,hachureGap:7,fillStyle:'dots'}});
    expect(loadSettings(DEFAULT_SETTINGS).imageRoughOptions).toMatchObject({hachureGap:7,fillStyle:'dots'});
    localStorage.setItem('scribble-settings-v2',JSON.stringify({
      ...DEFAULT_SETTINGS,imageRoughOptions:{...DEFAULT_SETTINGS.imageRoughOptions,hachureGap:'bad',seed:-5,disableMultiStroke:'yes',fillStyle:'not-style'}
    }));
    expect(loadSettings(DEFAULT_SETTINGS).imageRoughOptions).toMatchObject({
      hachureGap:1.5,seed:42,disableMultiStroke:false,fillStyle:'hachure',
    });
  });
});

describe('independent emote and badge default profiles', () => {
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
  it('applies a badge preset without changing emote or message roughness', () => {
    stubSettingsResizeObserver();
    const setSettings = settingsSpy();
    const view = render(<BasicTab
      settings={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true}}
      setSettings={setSettings} connected={false} />);
    expect(view.getByRole('button', {name:'Edit emotes'})).not.toBeNull();
    expect(view.getByRole('button', {name:'Edit badges'})).not.toBeNull();
    fireEvent.click(view.getByRole('button', {name:'Edit badges'}));
    expect(view.getByRole('slider', {name:'Roughness'}).getAttribute('aria-valuenow'))
      .toBe(String(DEFAULT_SETTINGS.badgeRoughness));
    fireEvent.click(view.getByRole('button', {name:'Bold badge'}));
    const update = requireSettingsUpdater(setSettings.mock.calls.at(-1)?.[0]);
    const next = update(DEFAULT_SETTINGS);
    expect(next.badgeRoughOptions.fillStyle).toBe('cross-hatch');
    expect(next.badgeRoughness).toBeGreaterThan(DEFAULT_SETTINGS.badgeRoughness);
    expect(next.imageRoughOptions).toEqual(DEFAULT_SETTINGS.imageRoughOptions);
    expect(next.emoteRoughness).toBe(DEFAULT_SETTINGS.emoteRoughness);
    expect(next.roughness).toBe(DEFAULT_SETTINGS.roughness);
  });
  it('lets each detailed options group be edited independently', () => {
    stubSettingsResizeObserver();
    const setSettings = settingsSpy();
    const view = render(<BasicTab
      settings={{...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true}}
      setSettings={setSettings} connected={false} />);
    fireEvent.click(view.getByRole('button', {name:'Edit badges'}));
    const badge = view.container.querySelector('[data-image-kind="badge"]');
    const input = badge?.querySelector<HTMLInputElement>('input[aria-label="Hachure gap"]');
    expect(input).not.toBeNull();
    if (!input) throw new Error('Missing hachure gap input');
    fireEvent.change(input,{target:{value:'5'}});
    const update=requireSettingsUpdater(setSettings.mock.calls.at(-1)?.[0]);
    const result=update(DEFAULT_SETTINGS);
    expect(result.badgeRoughOptions.hachureGap).toBe(5);
    expect(result.imageRoughOptions).toEqual(DEFAULT_SETTINGS.imageRoughOptions);
  });
});
