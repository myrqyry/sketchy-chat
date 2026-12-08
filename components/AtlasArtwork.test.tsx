import {act,cleanup,render} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {AtlasArtwork} from './AtlasArtwork';
import type {InkAtlas} from '../types';

describe('atlas artwork playback',()=>{
  afterEach(()=>{cleanup();vi.useRealTimers();});
  it('selects tiles and switches pages without replacing image sources or losing delays',()=>{
    vi.useFakeTimers();
    const atlas:InkAtlas={pages:[{dataUrl:'data:image/png;base64,first',width:160,height:80},{dataUrl:'data:image/png;base64,second',width:80,height:80}],
      frames:[{page:0,x:2,y:2,width:72,height:48},{page:0,x:82,y:2,width:72,height:48},{page:1,x:2,y:2,width:48,height:72}]};
    const view=render(<AtlasArtwork atlas={atlas} durations={[20,30,40]} alt="Atlas" width={36} height={24}/>);
    const root=view.getByRole('img',{name:'Atlas'});
    const crop=root.querySelector('svg');
    if(crop===null)throw new Error('Missing tile viewport');
    const images=Array.from(crop.querySelectorAll('image'));
    expect(crop.getAttribute('viewBox')).toBe('2 2 72 48');
    act(()=>{vi.advanceTimersByTime(20);});
    expect(crop.getAttribute('viewBox')).toBe('82 2 72 48');
    expect(images[0].getAttribute('visibility')).toBe('visible');
    act(()=>{vi.advanceTimersByTime(30);});
    expect(root.getAttribute('viewBox')).toBe('0 0 48 72');
    expect(images.map(image=>image.getAttribute('visibility'))).toEqual(['hidden','visible']);
    expect(images.map(image=>image.getAttribute('href'))).toEqual(atlas.pages.map(page=>page.dataUrl));
    act(()=>{vi.advanceTimersByTime(40);});
    expect(crop.getAttribute('viewBox')).toBe('2 2 72 48');
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
