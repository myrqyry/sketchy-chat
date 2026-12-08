import { describe, expect, it, vi } from 'vitest';
import { animateDeletion } from './deletionAnimation';

describe('moderation deletion effects',()=>{
  it.each(['scribble','crumple'] as const)('%s completes quickly, without animating layout dimensions',style=>{
    const root=document.createElement('div');
    root.innerHTML = '<div data-delete-mask><svg><path data-delete-line/><path data-delete-line/></svg></div>';
    document.body.append(root);
    const done=vi.fn();
    const animation=animateDeletion(root,style,1,done);
    expect(animation.duration()).toBeLessThan(0.7);
    const vars=animation.getChildren(true,true,true).map(child=>child.vars);
    expect(vars.every(variable=>!('height' in variable)&&!('width' in variable)&&!('margin' in variable))).toBe(true);
    animation.progress(1);
    expect(done).toHaveBeenCalledTimes(1);
    animation.kill();
    root.remove();
  });
});
