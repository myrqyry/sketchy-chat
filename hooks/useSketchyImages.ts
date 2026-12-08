import { useState, useEffect, useMemo, useRef } from 'react';
import { getSketchyImage, type SketchyImageOptions } from '../utils/sketchyImage';
import { imageRenderKey } from '../utils/imageRenderKey';
import type { SketchyImageResult } from '../types';

const EMPTY_SOURCES: Record<string, SketchyImageResult> = {};
const EMPTY_LOADING = new Set<string>();
const STYLE_DEBOUNCE_MS = 350;

interface RenderBatch {
  key: string;
  results: Map<string, SketchyImageResult | null>;
  readyAt: number;
}

export function useSketchyImages(
  urls: string[],
  enabled: boolean,
  options: SketchyImageOptions,
): { sources: Record<string, SketchyImageResult>; loading: Set<string> } {
  const urlKey = JSON.stringify([...new Set(urls)].sort());
  const optionsKey = imageRenderKey(options);
  const requested = useMemo(() => JSON.parse(urlKey) as string[], [urlKey]);
  const previous = useRef<RenderBatch | null>(null);
  const [display, setDisplay] = useState<RenderBatch | null>(null);

  useEffect(() => {
    if (!enabled) {
      previous.current = null;
      setDisplay(null);
      return;
    }

    const old = previous.current;
    const sameStyle = old?.key === optionsKey;
    const results = new Map<string, SketchyImageResult | null>();
    if (sameStyle && old) {
      for (const url of requested) {
        const existing = old.results.get(url);
        if (existing !== undefined) results.set(url, existing);
      }
    }
    // Incoming messages do not wait for the settings slider. Keep the
    // debounce deadline across URL changes during an actual style edit.
    const readyAt = sameStyle && old ? old.readyAt
      : old ? Date.now() + STYLE_DEBOUNCE_MS : Date.now();
    const batch: RenderBatch = { key: optionsKey, results, readyAt };
    previous.current = batch;
    setDisplay({ ...batch, results: new Map(results) });
    const missing = requested.filter(url => !results.has(url));
    if (!missing.length) return;

    let cancelled = false;
    const settle = (url: string, value: SketchyImageResult | null) => {
      if (cancelled) return;
      results.set(url, value);
      // Publish each result without waiting for the slowest sibling.
      setDisplay({ ...batch, results: new Map(results) });
    };
    const timer = setTimeout(() => {
      for (const url of missing) {
        void getSketchyImage(url, options).then(
          value => { settle(url, value); },
          () => { settle(url, null); },
        );
      }
    }, Math.max(0, readyAt - Date.now()));

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // The shared artwork key captures all render-relevant option changes.
  }, [enabled, requested, optionsKey]);

  return useMemo(() => {
    if (!enabled || !requested.length) return { sources: EMPTY_SOURCES, loading: EMPTY_LOADING };
    const results = display?.key === optionsKey ? display.results : undefined;
    const sources: Record<string, SketchyImageResult> = Object.create(null) as Record<string, SketchyImageResult>;
    const loading = new Set<string>();
    for (const url of requested) {
      const value = results?.get(url);
      if (value === undefined) loading.add(url);
      else if (value !== null) sources[url] = value;
    }
    return { sources, loading };
  }, [enabled, requested, optionsKey, display]);
}
