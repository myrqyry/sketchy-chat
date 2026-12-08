import { settingsSpy, requireSettingsUpdater, stubSettingsResizeObserver } from '../../test/settingsMocks';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BasicTab } from './BasicTab';
import { DEFAULT_SETTINGS } from './constants';

describe('compact emote and badge ink editor', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows one set of controls, switching between independent emote and badge values', () => {
    stubSettingsResizeObserver();
    const setSettings = settingsSpy();
    render(<BasicTab
      settings={{ ...DEFAULT_SETTINGS, sketchyEmotes: true, sketchyBadges: true }}
      setSettings={setSettings} connected={false} />);

    expect(screen.getByRole('button', { name: 'Edit emotes' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('slider', { name: 'Roughness' })).toHaveLength(1);
    expect(screen.getByRole('slider', { name: 'Roughness' }).getAttribute('aria-valuenow'))
      .toBe(String(DEFAULT_SETTINGS.emoteRoughness));
    expect(screen.getByRole('slider', { name: 'Fill weight' }).getAttribute('aria-valuenow'))
      .toBe(String(DEFAULT_SETTINGS.emoteFillWeight));
    expect(screen.getByRole('button', { name: 'Noto emote' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Soft emote' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Fine badge' })).toBeNull();
    expect(screen.queryByText('Detailed Emote Ink')).toBeNull();
    expect(screen.queryByText('Detailed Badge Ink')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit badges' }));
    expect(screen.getAllByRole('slider', { name: 'Roughness' })).toHaveLength(1);
    expect(screen.getByRole('slider', { name: 'Roughness' }).getAttribute('aria-valuenow'))
      .toBe(String(DEFAULT_SETTINGS.badgeRoughness));
    expect(screen.getByRole('slider', { name: 'Fill weight' }).getAttribute('aria-valuenow'))
      .toBe(String(DEFAULT_SETTINGS.badgeFillWeight));
    expect(screen.getByRole('button', { name: 'Fine badge' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Noto emote' })).toBeNull();
    expect(screen.queryByText('Detailed Emote Ink')).toBeNull();
    expect(screen.queryByText('Detailed Badge Ink')).toBeNull();
  });

  it('edits only the selected profile, including advanced settings', () => {
    stubSettingsResizeObserver();
    const setSettings = settingsSpy();
    const view=render(<BasicTab
      settings={{ ...DEFAULT_SETTINGS, sketchyEmotes: true, sketchyBadges: true }}
      setSettings={setSettings} connected={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit badges' }));
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Roughness' }), { key: 'ArrowRight' });
    let update = requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    expect(update(DEFAULT_SETTINGS).badgeRoughness).toBeCloseTo(DEFAULT_SETTINGS.badgeRoughness + 0.1);
    expect(update(DEFAULT_SETTINGS).emoteRoughness).toBe(DEFAULT_SETTINGS.emoteRoughness);
    expect(update(DEFAULT_SETTINGS).roughness).toBe(DEFAULT_SETTINGS.roughness);

    fireEvent.click(screen.getByRole('button', { name: 'Fine badge' }));
    update = requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    expect(update(DEFAULT_SETTINGS).badgeRoughOptions).toMatchObject({ hachureGap: 3 });
    expect(update(DEFAULT_SETTINGS).imageRoughOptions).toEqual(DEFAULT_SETTINGS.imageRoughOptions);

    expect(screen.queryByText('More ink settings')).toBeNull();
    const badge = view.container.querySelector('[data-image-kind="badge"]');
    expect(badge).not.toBeNull();
    expect(badge?.tagName).not.toBe('DETAILS');
    expect(badge?.querySelector('summary')).toBeNull();
    expect(badge?.querySelectorAll('[data-rough-key]')).toHaveLength(16);
    expect(badge?.querySelector('[data-rough-key="disableMultiStroke"] [data-checkbox-icon]')).not.toBeNull();
    expect(badge?.querySelectorAll('fieldset')).toHaveLength(2);
    expect(badge?.querySelector('[role="slider"][data-rough-range-key="hachureGap"]')).not.toBeNull();
    const gap = badge?.querySelector<HTMLInputElement>('input[aria-label="Hachure gap"]');
    expect(gap).not.toBeNull();
    if (!gap) throw new Error('Missing hachure gap input');
    fireEvent.change(gap, { target: { value: '5' } });
    update = requireSettingsUpdater(setSettings.mock.lastCall?.[0]);
    expect(update(DEFAULT_SETTINGS).badgeRoughOptions.hachureGap).toBe(5);
    expect(update(DEFAULT_SETTINGS).imageRoughOptions).toEqual(DEFAULT_SETTINGS.imageRoughOptions);
  });

  it('does not mount duplicated settings for hidden or disabled image types', () => {
    stubSettingsResizeObserver();
    const { container } = render(<BasicTab
      settings={{ ...DEFAULT_SETTINGS, sketchyEmotes: false, sketchyBadges: true }}
      setSettings={settingsSpy()} connected={false} />);
    expect(screen.queryByRole('button', { name: 'Edit emotes' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit badges' }).getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('[data-compact-ink-control]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-noto-rough-settings]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-rough-key]')).toHaveLength(16);
    expect(container.querySelector('details[data-noto-rough-settings]')).toBeNull();
  });
});
