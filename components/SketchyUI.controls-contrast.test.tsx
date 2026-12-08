import React from 'react';
import { describe,it,expect,vi,beforeEach,afterEach } from 'vitest';
import { render,screen,fireEvent } from '@testing-library/react';
import { SketchyCheckbox,SketchyButton } from './SketchyUI';
import { SettingsThemeProvider } from './SettingsPanel/SettingsThemeContext';

const theme={
  backgroundColor:'#1e1e2e',surfaceColor:'#313244',strokeColor:'#11111b',
  textColor:'#cdd6f4',accentColor:'#cba6f7',
};
beforeEach(()=>vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}}));
afterEach(()=>vi.unstubAllGlobals());

describe('legible sketch controls',()=>{
  it('renders a comfortably-sized check with strong mark and accessible hit target',()=>{
    const change=vi.fn();
    const view=render(<SettingsThemeProvider value={theme}>
      <SketchyCheckbox checked label="Sketchy Emotes" onChange={change}/>
      <SketchyCheckbox checked={false} label="Sketchy Badges" onChange={change}/>
    </SettingsThemeProvider>);
    const on=screen.getByRole('checkbox',{name:'Sketchy Emotes'});
    const off=screen.getByRole('checkbox',{name:'Sketchy Badges'});
    const checked=on.closest('[data-sketchy-checkbox]')!;
    expect(checked.getAttribute('data-state')).toBe('checked');
    expect(off.closest('[data-sketchy-checkbox]')?.getAttribute('data-state')).toBe('unchecked');
    const icon=checked.querySelector<HTMLElement>('[data-checkbox-icon]');
    if (!icon) throw new Error('Missing visible checkbox artwork');
    expect(parseInt(icon.style.width,10)).toBeGreaterThanOrEqual(24);
    expect(parseInt(icon.style.height,10)).toBeGreaterThanOrEqual(24);
    expect(checked.className).toContain('min-h-');
    expect(on.className).toContain('focus-visible');
    fireEvent.click(off);
    expect(change).toHaveBeenCalledWith(true);
    expect(view.container.querySelectorAll('[data-checkbox-icon]')).toHaveLength(2);
  });
  it('makes selected emote/badge buttons distinct and thumb-sized',()=>{
    const view=render(<SettingsThemeProvider value={theme}>
      <SketchyButton onClick={()=>{}} size="sm" variant="primary" ariaPressed ariaLabel="Edit emotes">Emotes</SketchyButton>
      <SketchyButton onClick={()=>{}} size="sm" variant="secondary" ariaPressed={false} ariaLabel="Edit badges">Badges</SketchyButton>
    </SettingsThemeProvider>);
    const on=screen.getByRole('button',{name:'Edit emotes'});
    const off=screen.getByRole('button',{name:'Edit badges'});
    expect(on.getAttribute('aria-pressed')).toBe('true');
    expect(on.getAttribute('data-active')).toBe('true');
    expect(off.getAttribute('data-active')).toBe('false');
    expect(on.style.backgroundColor).not.toBe('transparent');
    expect(on.style.color).not.toBe(off.style.color);
    expect(on.className).toContain('min-h-');
    expect(view.container.querySelectorAll('[aria-pressed]')).toHaveLength(2);
  });
});
