import React, { useRef } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOffscreenMessageCleanup } from './useOffscreenMessageCleanup';

type Entry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting' | 'boundingClientRect' | 'rootBounds'>;
let report: ((entries: IntersectionObserverEntry[]) => void) | null = null;
let options: IntersectionObserverInit | undefined;
const observe = vi.fn();
const disconnect = vi.fn();

const Example: React.FC<{
  ids?: string[];
  enabled?: boolean;
  edge?: 'top'|'left';
  onCull: (ids: string[]) => void;
}> = ({ ids = ['old', 'new'], enabled = true, edge = 'top', onCull }) => {
  const boardRef = useRef<HTMLDivElement>(null);
  useOffscreenMessageCleanup({ boardRef, activeIds: ids, enabled, edge, onCull });
  return <div ref={boardRef}>
    <div className="message-stack">
      <div data-message-id="old">old</div>
      <div data-message-id="new">new</div>
      <div data-message-id="retiring">retiring</div>
    </div>
  </div>;
};

const fire = (element: Element, top: number, bottom: number, isIntersecting = false) => {
  if (!report) throw new Error('No observer registered');
  const entry: Entry = {
    target: element,
    isIntersecting,
    boundingClientRect: { top, bottom } as DOMRectReadOnly,
    rootBounds: { top: 100, bottom: 800 } as DOMRectReadOnly,
  };
  act(() => report?.([entry as IntersectionObserverEntry]));
};

describe('offscreen message cleanup', () => {
  beforeEach(() => {
    report = null;
    options = undefined;
    observe.mockReset();
    disconnect.mockReset();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback, init?: IntersectionObserverInit) {
        report = entries => { callback(entries, this as unknown as IntersectionObserver); };
        options = init;
      }
      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
      takeRecords = vi.fn();
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('unloads only active messages wholly above the extended viewport', () => {
    const onCull = vi.fn();
    const view = render(<Example onCull={onCull} />);
    const old = view.container.querySelector('[data-message-id="old"]')!;
    const next = view.container.querySelector('[data-message-id="new"]')!;
    const retiring = view.container.querySelector('[data-message-id="retiring"]')!;
    expect(options?.root).toBe(view.container.firstElementChild);
    expect(observe.mock.calls.map(call => (call[0] as Element).getAttribute('data-message-id')))
      .toEqual(['old', 'new']);
    fire(old, 15, 90);
    expect(onCull).toHaveBeenCalledOnce();
    expect(onCull).toHaveBeenCalledWith(['old']);
    fire(next, 90, 115);
    fire(next, 810, 850);
    fire(retiring, 0, 20);
    expect(onCull).toHaveBeenCalledOnce();
  });

  it('culls fully offscreen entries regardless of scrollback state in ephemeral overlay mode', () => {
    const onCull = vi.fn();
    const view = render(<Example onCull={onCull} />);
    expect(options?.rootMargin).toBe('32px 0px 0px 0px');
    fire(view.container.querySelector('[data-message-id="old"]')!, 10, 40);
    expect(onCull).toHaveBeenCalledWith(['old']);
  });

  it('culls only fully departed horizontal messages, not messages on the right',()=>{
    const onCull=vi.fn();
    const view=render(<Example edge="left" onCull={onCull}/>);
    const target=view.container.querySelector('[data-message-id="old"]')!;
    const horizontal=(left:number,right:number)=>act(()=>report?.([{
      target,isIntersecting:false,boundingClientRect:{left,right},rootBounds:{left:100,right:800},
    } as IntersectionObserverEntry]));
    expect(options?.rootMargin).toBe('0px 0px 0px 32px');
    horizontal(810,900);
    horizontal(80,120);
    expect(onCull).not.toHaveBeenCalled();
    horizontal(10,90);
    expect(onCull).toHaveBeenCalledWith(['old']);
  });

  it('does not observe anything in unsupported layouts and disconnects on cleanup', () => {
    const onCull = vi.fn();
    const view = render(<Example onCull={onCull} enabled={false} />);
    expect(observe).not.toHaveBeenCalled();
    view.unmount();
    expect(onCull).not.toHaveBeenCalled();
  });
});
