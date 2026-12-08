import { settingsSpy, requireSettingsUpdater, stubSettingsResizeObserver } from '../../test/settingsMocks';
import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {BasicTab} from './BasicTab';
import {DEFAULT_SETTINGS} from './constants';

describe('Basic settings organization',()=>{
 beforeEach(()=>{stubSettingsResizeObserver();});
 afterEach(()=>vi.unstubAllGlobals());
 it('groups overlay sizing separately from message text and media effects',()=>{
   const settings={...DEFAULT_SETTINGS,sketchyEmotes:true,sketchyBadges:true,doodleEnabled:true,shadowEnabled:true,enableTextWrapping:true};
   const view=render(<BasicTab settings={settings} setSettings={settingsSpy()} connected={false}/>);
   const section=(id:string)=>view.container.querySelector('[data-settings-section="'+id+'"]');
   expect(section('layout')).not.toBeNull();
   expect(section('text')).not.toBeNull();
   expect(section('media')).not.toBeNull();
   expect(section('decoration')).not.toBeNull();
   expect(section('connection')).not.toBeNull();
   expect(section('media')?.textContent).toContain('Emotes & Badges');
   expect(section('media')?.textContent).toContain('Sketchy Emotes');
   expect(section('media')?.textContent).toContain('Sketchy Badges');
   expect(screen.getByRole('button',{name:'Edit emotes'})).not.toBeNull();
   expect(screen.getByRole('button',{name:'Edit badges'})).not.toBeNull();
   expect(screen.getAllByRole('slider',{name:'Roughness'})).toHaveLength(1);
   expect(section('media')?.querySelectorAll('[data-compact-ink-control]')).toHaveLength(2);
   fireEvent.click(screen.getByRole('button',{name:'Edit badges'}));
   expect(screen.getByRole('slider',{name:'Roughness'}).getAttribute('aria-valuenow'))
     .toBe(String(settings.badgeRoughness));
   expect(section('text')?.textContent).toContain('Chat Font');
   expect(section('text')?.textContent).toContain('Wrap Text');
   expect(section('text')?.textContent).toContain('Max Lines');
   expect(section('text')?.textContent).toContain('Text Size');
   expect(section('decoration')?.textContent).toContain('Doodle Density');
   expect(section('decoration')?.textContent).toContain('User Colors');
   expect(section('decoration')?.textContent).toContain('Drop Shadow Depth');
   expect(section('layout')?.textContent).toContain('Message Width');
   expect(section('layout')?.textContent).toContain('Message Spacing');
   expect(screen.getAllByRole('slider',{name:/^Message Spacing/})).toHaveLength(1);
   expect(section('layout')?.textContent).toContain('Exit Edge Fade');
   expect(screen.getAllByRole('slider',{name:/^Exit Edge Fade/})).toHaveLength(1);

   expect(section('layout')?.textContent).toContain('Max Messages');
   expect(section('layout')?.textContent).not.toContain('Emotes & Badges');
   expect(screen.getAllByRole('slider',{name:'Roughness'})).toHaveLength(1);
 });
 it('stores whole-pixel spacing when the new slider moves',()=>{
   const update=settingsSpy();
   render(<BasicTab settings={{...DEFAULT_SETTINGS,messageSpacing:16}} setSettings={update} connected={false}/>);
   const slider=screen.getByRole('slider',{name:/^Message Spacing/});
   fireEvent.keyDown(slider,{key:'ArrowLeft'});
   expect(update).toHaveBeenCalled();
   const next=requireSettingsUpdater(update.mock.lastCall?.[0])(DEFAULT_SETTINGS);
   expect(next.messageSpacing).toBe(15);
 });

 it('hides only dependent controls when their corresponding feature is off',()=>{
   const view=render(<BasicTab settings={{...DEFAULT_SETTINGS,sketchyEmotes:false,sketchyBadges:true,doodleEnabled:false,enableTextWrapping:false}} setSettings={settingsSpy()} connected={false}/>);
   expect(view.queryByRole('button',{name:'Edit emotes'})).toBeNull();
   expect(view.getByRole('button',{name:'Edit badges'})).not.toBeNull();
   expect(view.container.querySelector('[data-settings-section="text"]')?.textContent).not.toContain('Max Lines');
   expect(view.container.querySelector('[data-settings-section="decoration"]')?.textContent).not.toContain('Doodle Density');
 });
});
