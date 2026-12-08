import { settingsSpy, requireSettingsUpdater, stubSettingsResizeObserver } from '../../test/settingsMocks';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BasicTab } from './BasicTab';
import { DEFAULT_SETTINGS } from './constants';

describe('linked emote, Unicode emoji, and badge Rough ink', () => {
  it('shows one shared Rough editor and both independent size/stroke pairs without separate menus', () => {
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const settings={...DEFAULT_SETTINGS,linkImageRoughSettings:true,sketchyEmotes:true,sketchyBadges:true};
    const view=render(<BasicTab settings={settings} setSettings={setSettings} connected={false} />);
    expect(screen.getByText('Share Rough ink across emotes, emoji & badges')).not.toBeNull();
    expect(view.container.querySelector('[data-shared-ink-editor]')).not.toBeNull();
    expect(screen.queryByRole('button',{name:'Edit emotes'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Edit badges'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Noto emote'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Fine badge'})).toBeNull();
    expect(view.container.querySelectorAll('[data-noto-rough-settings]')).toHaveLength(1);
    expect(screen.getAllByRole('slider',{name:'Roughness'})).toHaveLength(1);
    expect(screen.getAllByRole('slider',{name:'Fill weight'})).toHaveLength(1);
    expect(screen.getByRole('slider',{name:'Emote size'})).toBeTruthy();
    expect(screen.getByRole('slider',{name:'Badge size'})).toBeTruthy();
    expect(screen.getByRole('slider',{name:'Emote stroke'})).toBeTruthy();
    expect(screen.getByRole('slider',{name:'Badge stroke'})).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('slider',{name:'Roughness'}),{key:'ArrowRight'});
    const update=requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    const next=update(settings);
    expect(next.emoteRoughness).toBeCloseTo(settings.emoteRoughness+0.1);
    expect(next.badgeRoughness).toBe(settings.badgeRoughness);
    view.unmount();
    vi.unstubAllGlobals();
  });

  it('restores the separate editors when sharing is off', () => {
    stubSettingsResizeObserver();
    const view=render(<BasicTab settings={{...DEFAULT_SETTINGS, linkImageRoughSettings:false,
      sketchyEmotes:true, sketchyBadges:true}} setSettings={settingsSpy()} connected={false} />);
    expect(screen.getByRole('button',{name:'Edit emotes'})).toBeTruthy();
    expect(screen.getByRole('button',{name:'Edit badges'})).toBeTruthy();
    expect(screen.getByRole('button',{name:'Noto emote'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Edit badges'}));
    expect(screen.getByRole('button',{name:'Fine badge'})).toBeTruthy();
    expect(view.container.querySelector('[data-shared-ink-editor]')).toBeNull();
    view.unmount();
    vi.unstubAllGlobals();
  });

});
