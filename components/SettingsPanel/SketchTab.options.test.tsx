import { settingsSpy, requireSettingsUpdater, stubSettingsResizeObserver } from '../../test/settingsMocks';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { SketchTab } from './SketchTab';
import { DEFAULT_SETTINGS } from './constants';
vi.mock('../ScribbleBox', () => ({ default: ({children}:{children:React.ReactNode}) => <div>{children}</div> }));
describe('message rough option completeness',()=>{
  const props = {
    settings: DEFAULT_SETTINGS, setSettings: settingsSpy(),
    customDashInput: '', ensureCustomStrokeDash: (v:number[])=>v,
    parseDashPattern: vi.fn(), updateCustomStrokeDashValue:vi.fn(),
    addCustomStrokeDashValue:vi.fn(), removeCustomStrokeDashValue:vi.fn(),
    handlePresetChange:vi.fn(),
  };
  it('offers fill-shape gain, fill dash and message seed offset controls',()=>{
    stubSettingsResizeObserver();
    const setSettings=settingsSpy();
    const view=render(<SketchTab {...props} setSettings={setSettings}/>);
    expect(view.getByText(/Fill Shape Roughness Gain/)).not.toBeNull();
    expect(view.getByLabelText('Fill Dash Pattern')).not.toBeNull();
    expect(view.getByText(/Message Seed Variation/)).not.toBeNull();
    fireEvent.change(view.getByLabelText('Fill Dash Pattern'),{target:{value:'4, 2, 1, 3'}});
    const fn=requireSettingsUpdater(setSettings.mock.calls.at(-1)?.[0]);
    expect(typeof fn).toBe('function');
    expect(fn(DEFAULT_SETTINGS).fillLineDash).toEqual([4,2,1,3]);
  });
});
