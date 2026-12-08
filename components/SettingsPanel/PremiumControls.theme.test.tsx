import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {PremiumControls} from './PremiumControls';

beforeEach(()=>vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}}));
afterEach(()=>vi.unstubAllGlobals());

describe('premium effects controls styling',()=>{
 it('uses scoped theme-aware controls while retaining accessible labels and changes',()=>{
  const change=vi.fn();
  const view=render(<PremiumControls value={{}} onChange={change}/>);
  const group=view.container.querySelector('[data-premium-controls]');
  expect(group).not.toBeNull();
  expect(group?.classList.contains('sketchy-premium-controls')).toBe(true);
  const checkbox=screen.getByRole('checkbox',{name:'Glow'});
  fireEvent.click(checkbox);
  expect(change).toHaveBeenCalledWith(expect.objectContaining({glow:expect.any(Object)}));
 });
});
