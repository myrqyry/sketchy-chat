import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('./SketchyUI', () => ({
  SketchyButton: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) =>
    <button type="button" onClick={onClick} disabled={disabled}>{children}</button>,
  SketchySlider: ({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) =>
    <input type="range" aria-label={label} value={value} onChange={e => { onChange(Number(e.target.value)); }}/>,
  SketchySelect: ({ value, options, onChange, ariaLabel }: { value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; ariaLabel?: string }) =>
    <select aria-label={ariaLabel} value={value} onChange={e => { onChange(e.target.value); }}>
      {options.map(o => <option value={o.value} key={o.value}>{o.label}</option>)}
    </select>,
  SketchyInput: ({ value, onChange, hint, type = 'text', min, max, step }: { value: string; onChange: (value: string) => void; hint?: string; type?: string; min?: number; max?: number; step?: number }) =>
    <input aria-label={hint} type={type} value={value} min={min} max={max} step={step} onChange={e => { onChange(e.target.value); }} />,
  SketchyCheckbox: ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) =>
    <label>{label}<input type="checkbox" checked={checked} onChange={e => { onChange(e.target.checked); }} /></label>,
}));

import { RoughSvgWorkbench } from './RoughSvgWorkbench';

describe('RoughSvgWorkbench', () => {
  it('renders an original/rough preview and exports the generated vector SVG', async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copy } });
    render(<RoughSvgWorkbench />);
    expect(screen.getByTestId('svg-rough-workbench')).not.toBeNull();
    expect(screen.getByTestId('rough-svg-preview')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Copy SVG' }));
    await waitFor(() => { expect(copy).toHaveBeenCalledWith(expect.stringMatching(/<svg[\s\S]+<path/)); });
    fireEvent.click(screen.getByRole('button', { name: 'Original' }));
    expect(screen.getByTestId('rough-svg-preview').querySelector('[data-original-svg-output]')?.getAttribute('style')).not.toContain('none');
  });


  it('provides applicable Noto settings and uses advanced options in exported SVG', async () => {
    const clipboard = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: clipboard } });
    const view = render(<RoughSvgWorkbench />);
    const lab = view.getByTestId('svg-rough-workbench');
    expect(lab.querySelectorAll('[data-rough-key]')).toHaveLength(13);
    const fill = screen.getByRole('combobox', {name:'Fill style'});
    fireEvent.change(fill,{target:{value:'cross-hatch'}});
    const seed = screen.getByRole('spinbutton',{name:'Seed (0 = random)'});
    fireEvent.change(seed,{target:{value:'43'}});
    fireEvent.click(screen.getByRole('button',{name:'Copy SVG'}));
    await waitFor(()=>{ expect(clipboard).toHaveBeenCalledWith(expect.stringContaining('<svg')); });
    const first = clipboard.mock.lastCall?.[0];
    fireEvent.change(seed,{target:{value:'44'}});
    fireEvent.click(screen.getByRole('button',{name:'Copy SVG'}));
    await waitFor(()=>{ expect(clipboard).toHaveBeenCalledTimes(2); });
    expect(clipboard.mock.lastCall?.[0]).not.toBe(first);
  });

  it('shows rough controls only in Rough mode, restoring previous pattern parameters',()=>{
    render(<RoughSvgWorkbench />);
    const fill=screen.getByRole('combobox',{name:'Fill style'});
    fireEvent.change(fill,{target:{value:'dashed'}});
    fireEvent.change(screen.getByRole('spinbutton',{name:'Dash gap'}),{target:{value:'8'}});
    fireEvent.change(fill,{target:{value:'solid'}});
    expect(screen.queryByRole('spinbutton',{name:'Dash gap'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Original'}));
    expect(screen.queryByRole('combobox',{name:'Fill style'})).toBeNull();
    expect(screen.getByRole('spinbutton',{name:'Icon size (px)'})).not.toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Rough'}));
    fireEvent.change(screen.getByRole('combobox',{name:'Fill style'}),{target:{value:'dashed'}});
    expect((screen.getByRole('spinbutton',{name:'Dash gap'}) as HTMLInputElement).value).toBe('8');
  });
  it('applies independent icon appearance controls to the SVG export',async () => {
    const clipboard = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: clipboard } });
    render(<RoughSvgWorkbench />);
    fireEvent.change(screen.getByRole('spinbutton',{name:'Icon size (px)'}),{target:{value:'96'}});
    fireEvent.change(screen.getByRole('combobox',{name:'Icon flip'}),{target:{value:'horizontal'}});
    fireEvent.change(screen.getByRole('combobox',{name:'Icon rotation'}),{target:{value:'90'}});
    fireEvent.click(screen.getByRole('button',{name:'Copy SVG'}));
    await waitFor(()=>{ expect(clipboard).toHaveBeenCalledTimes(1); });
    const result=clipboard.mock.lastCall?.[0];
    expect(result).toContain('width="96"');
    expect(result).toContain('rotate(90)');
    expect(result).toContain('scale(-1 1)');
  });

  it('rejects invalid pasted content without replacing the last valid preview', () => {
    render(<RoughSvgWorkbench />);
    const before = screen.getByTestId('rough-svg-preview').querySelector('img')?.getAttribute('src');
    fireEvent.change(screen.getByRole('textbox', { name: 'SVG markup' }), { target: { value: '<script>alert(1)</script>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Render SVG' }));
    expect(screen.getByRole('alert').textContent).toMatch(/SVG/i);
    expect(screen.getByTestId('rough-svg-preview').querySelector('img')?.getAttribute('src')).toBe(before);
  });
});
