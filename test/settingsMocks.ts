import type { Dispatch, SetStateAction } from 'react';
import { vi } from 'vitest';
import type { AppSettings } from '../types';

export function settingsSpy() {
  return vi.fn<Dispatch<SetStateAction<AppSettings>>>();
}

export function requireSettingsUpdater(update: SetStateAction<AppSettings> | undefined) {
  if (typeof update !== 'function') throw new Error('Expected a functional settings update');
  return update;
}

export function stubSettingsResizeObserver() {
  vi.stubGlobal('ResizeObserver', class {
    observe = vi.fn<ResizeObserver['observe']>();
    unobserve = vi.fn<ResizeObserver['unobserve']>();
    disconnect = vi.fn<ResizeObserver['disconnect']>();
  });
}
