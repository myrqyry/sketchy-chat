import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSketchyImage } from '../utils/sketchyImage';
import type { SketchyImageResult } from '../types';
import { useSketchyImages } from './useSketchyImages';

vi.mock('../utils/sketchyImage', () => ({ getSketchyImage: vi.fn() }));
const base = { roughness: 1.6, size: 32, stroke: '#111', background: '#fff' };
const artwork = (name: string): SketchyImageResult => ({ dataUrl: 'data:image/svg+xml,' + name });
function deferred() {
  let resolve: (result: SketchyImageResult) => void = () => { throw new Error('Deferred not initialized'); };
  const promise = new Promise<SketchyImageResult>(done => { resolve = done; });
  return { promise, resolve };
}

describe('useSketchyImages progressive presentation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(getSketchyImage).mockReset().mockImplementation(url => Promise.resolve(artwork(url)));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts new messages without the slider debounce and shows each image independently', async () => {
    const slow = deferred();
    vi.mocked(getSketchyImage).mockImplementation(url => url === 'slow' ? slow.promise : Promise.resolve(artwork(url)));
    const { result } = renderHook(() => useSketchyImages(['fast', 'slow', 'fast'], true, base));
    expect(result.current.loading).toEqual(new Set(['fast', 'slow']));
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current.sources.fast).toEqual(artwork('fast'));
    expect(result.current.loading).toEqual(new Set(['slow']));
    expect(getSketchyImage).toHaveBeenCalledTimes(2);
    await act(async () => { slow.resolve(artwork('slow')); await slow.promise; });
    expect(result.current.sources.slow).toEqual(artwork('slow'));
    expect(result.current.loading.size).toBe(0);
  });

  it('preserves existing artwork when only URLs or display colors change', async () => {
    const { result, rerender } = renderHook(({ urls, options }) => useSketchyImages(urls, true, options), {
      initialProps: { urls: ['a'], options: base },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    rerender({ urls: ['a', 'b'], options: { ...base, stroke: '#900', background: '#000' } });
    expect(result.current.sources.a).toEqual(artwork('a'));
    expect(result.current.loading).toEqual(new Set(['b']));
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(vi.mocked(getSketchyImage).mock.calls.map(call => call[0])).toEqual(['a','b']);
    rerender({ urls: ['b'], options: base });
    expect(result.current.sources).toEqual({ b: artwork('b') });
    expect(result.current.loading.size).toBe(0);
  });

  it('debounces real style changes, invalidates stale artwork and ignores old completions', async () => {
    const slow = deferred();
    vi.mocked(getSketchyImage).mockImplementationOnce(() => slow.promise);
    const { result, rerender } = renderHook(({ options }) => useSketchyImages(['a'], true, options), {
      initialProps: { options: base },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    rerender({ options: { ...base, roughness: 2 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); slow.resolve(artwork('old')); });
    expect(result.current.sources).toEqual({});
    expect(result.current.loading).toEqual(new Set(['a']));
    rerender({ options: { ...base, roughness: 3 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(349); });
    expect(getSketchyImage).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(vi.mocked(getSketchyImage).mock.calls[1][1]?.roughness).toBe(3);
    expect(result.current.sources.a).toEqual(artwork('a'));
  });

  it('does not shorten an active style debounce when the URL list changes', async () => {
    const { result, rerender } = renderHook(({ urls, options }) => useSketchyImages(urls, true, options), {
      initialProps: { urls: ['a'], options: base },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    rerender({ urls: ['a'], options: { ...base, roughness: 3 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });
    rerender({ urls: ['a', 'b'], options: { ...base, roughness: 3 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(199); });
    expect(getSketchyImage).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(getSketchyImage).toHaveBeenCalledTimes(3);
    expect(result.current.loading.size).toBe(0);
  });

  it('settles failed images independently and does not expose removed or disabled results', async () => {
    const slow = deferred();
    vi.mocked(getSketchyImage).mockImplementation(url => url === 'slow' ? slow.promise : Promise.reject(new Error('failed')));
    const { result, rerender } = renderHook(({ enabled, urls }) => useSketchyImages(urls, enabled, base), {
      initialProps: { enabled: true, urls: ['bad','slow'] },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current.loading).toEqual(new Set(['slow']));
    rerender({ enabled: false, urls: ['slow'] });
    await act(async () => { slow.resolve(artwork('slow')); await slow.promise; });
    expect(result.current.sources).toEqual({});
    expect(result.current.loading.size).toBe(0);
  });
});
