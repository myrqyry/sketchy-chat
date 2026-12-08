import {describe,it,expect} from 'vitest';
import {ANIMATION_PRESETS,EXIT_ANIMATIONS} from './constants';

const ids=(items:{id:string}[])=>items.map(item=>item.id);

describe('scribbly paper animation curation',()=>{
  it('offers only entrances that fit the physical hand-drawn material language',()=>{
    expect(ids(ANIMATION_PRESETS)).toEqual([
      'paper-slide','handwritten','stamp','wobble','drop','fold','typewriter','none',
    ]);
    expect(ANIMATION_PRESETS.map(item=>item.label)).toEqual([
      '📄 Paper Slide','✍️ Handwritten','🔖 Stamp','〰️ Wobble','⬇️ Drop In','🗒️ Paper Unfold','⌨️ Typewriter','⏸️ None',
    ]);
  });

  it('offers only exits that read as paper/ink movement rather than digital effects',()=>{
    expect(ids(EXIT_ANIMATIONS)).toEqual(['fade','slide','crumple','wipe','float','none']);
    expect(EXIT_ANIMATIONS.map(item=>item.label)).toEqual([
      'Paper Fade','Slide Away','Crumple','Erase / Wipe','Float Away','Instant',
    ]);
  });
});
