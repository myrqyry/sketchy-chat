import { describe, expect, it, vi } from 'vitest';
import { createTraceCache } from './rustorizerTrace';

describe('Rustorizer geometry cache', () => {
  it('coalesces identical pixels across separate style conversions and does not cache failures', async () => {
    const cache = createTraceCache(2);
    const pixels = new Uint8Array([1, 2, 3, 255]);
    const trace = vi.fn(() => Promise.resolve('<svg/>'));
    await Promise.all([cache(pixels, 1, 1, trace), cache(pixels.slice(), 1, 1, trace)]);
    await cache(pixels, 1, 1, trace);
    expect(trace).toHaveBeenCalledTimes(1);
    await cache(new Uint8Array([1, 2, 4, 255]), 1, 1, trace);
    expect(trace).toHaveBeenCalledTimes(2);
    const fail = vi.fn(() => Promise.resolve(null));
    const other = new Uint8Array([0, 0, 0, 0]);
    await cache(other, 1, 1, fail);
    await cache(other, 1, 1, fail);
    expect(fail).toHaveBeenCalledTimes(2);
  });
});

describe('Rustorizer worker recovery', () => {
  it('backs off after a worker timeout instead of stalling each successive frame', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    let workers = 0;
    let terminated = 0;
    vi.stubGlobal('Worker', class {
      constructor() { workers++; }
      postMessage() { /* deliberately unresponsive */ }
      terminate() { terminated++; }
    });
    vi.stubGlobal('ImageData', class { readonly data = new Uint8ClampedArray(); });
    const context = vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null}, 'getContext').mockReturnValue({
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    const blob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => {
      callback({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)) } as Blob);
    });
    try {
      const { traceRustorizer } = await import('./rustorizerTrace');
      const first = traceRustorizer(new Uint8Array([1, 2, 3, 255]), 1, 1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(await first).toBeNull();
      expect(terminated).toBe(1);

      const second = traceRustorizer(new Uint8Array([4, 5, 6, 255]), 1, 1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(await second).toBeNull();
      expect(workers).toBe(1);

      await vi.advanceTimersByTimeAsync(30_000);
      const third = traceRustorizer(new Uint8Array([7, 8, 9, 255]), 1, 1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(await third).toBeNull();
      expect(workers).toBe(2);
    } finally {
      context.mockRestore();
      blob.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
