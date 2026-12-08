import type { SketchyImageResult } from '../types';

/** Conservative estimate for retained strings, not a measurement of JS heap. */
export function estimateImageResultBytes(result: SketchyImageResult): number {
  const strings = new Set([result.dataUrl, ...(result.frames ?? []), ...(result.atlas?.pages.map(page=>page.dataUrl) ?? [])]);
  let bytes = 64 + (result.frameDurations?.length ?? 0) * 8 + (result.atlas?.frames.length ?? 0)*40;
  for (const value of strings) bytes += value.length * 2;
  return bytes;
}

export function createImageResultCache(maxEntries: number, maxBytes: number) {
  type Request = Promise<SketchyImageResult>;
  const pending = new Map<string, Request>();
  const settled = new Map<string, { request: Request; bytes: number }>();
  let total = 0;
  const remove = (key: string) => {
    const entry = settled.get(key);
    if (entry) total -= entry.bytes;
    settled.delete(key);
  };
  return {
    get(key: string): Request | undefined {
      const active = pending.get(key);
      if (active) return active;
      const entry = settled.get(key);
      if (!entry) return undefined;
      settled.delete(key);
      settled.set(key, entry);
      return entry.request;
    },
    delete(key: string): void {
      pending.delete(key);
      remove(key);
    },
    set(key: string, request: Request): void {
      remove(key);
      pending.set(key, request);
      void request.then(result => {
        if (pending.get(key) !== request) return;
        pending.delete(key);
        const bytes = estimateImageResultBytes(result);
        if (bytes > maxBytes) return;
        settled.set(key, { request, bytes });
        total += bytes;
        while (total > maxBytes || settled.size > maxEntries) {
          const oldest: string | undefined = settled.keys().next().value as string | undefined;
          if (oldest === undefined) break;
          remove(oldest);
        }
      }, () => {
        if (pending.get(key) === request) pending.delete(key);
      });
    },
  };
}
