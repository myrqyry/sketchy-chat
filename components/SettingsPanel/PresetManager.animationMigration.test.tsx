import React from 'react';
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {PresetManager} from './PresetManager';
import {DEFAULT_SETTINGS} from './constants';

describe('PresetManager legacy animation migration',()=>{
  beforeEach(()=>{
    localStorage.clear();
    vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});
  });

  it('normalizes removed entry/exit effects when loading an older custom preset',()=>{
    localStorage.setItem('sketchy-chat-presets:v1',JSON.stringify([{
      id:'old',name:'Old Motion',createdAt:1,
      settings:{...DEFAULT_SETTINGS,entryAnimation:'glitch',exitAnimation:'explode'},
    }]));
    const onLoad=vi.fn();
    render(<PresetManager settings={DEFAULT_SETTINGS} onLoad={onLoad}/>);
    fireEvent.click(screen.getByRole('button',{name:'Old Motion'}));
    expect(onLoad).toHaveBeenCalledWith(expect.objectContaining({
      entryAnimation:'paper-slide',
      exitAnimation:'crumple',
    }));
  });
});
