import { afterEach, describe, expect, it, vi } from 'vitest';
import { observeServiceWorkerUpdates } from './serviceWorkerUpdates';

type MockSW = EventTarget & {
  controller: object | null;
  getRegistration: ReturnType<typeof vi.fn>;
};
const original = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');

const stubServiceWorker = (controlled: boolean) => {
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? {} : null,
    getRegistration: vi.fn(() => Promise.resolve({update: vi.fn(() => Promise.resolve())})),
  }) as MockSW;
  Object.defineProperty(navigator, 'serviceWorker', {configurable: true, value: sw});
  return sw;
};

afterEach(() => {
  if (original) Object.defineProperty(navigator, 'serviceWorker', original);
  else Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('service-worker upgrade notices', () => {
  it('announces upgrade of an already-controlled page exactly when the new worker takes control', () => {
    const sw = stubServiceWorker(true);
    const onUpdate = vi.fn();
    const detach = observeServiceWorkerUpdates(onUpdate);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    detach();
    sw.dispatchEvent(new Event('controllerchange'));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('does not announce first install, but detects a later upgrade within the same tab', () => {
    const sw = stubServiceWorker(false);
    const onUpdate = vi.fn();
    const detach = observeServiceWorkerUpdates(onUpdate);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(onUpdate).not.toHaveBeenCalled();
    sw.dispatchEvent(new Event('controllerchange'));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    detach();
  });

  it('is a no-op without a service worker', () => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
    const onUpdate = vi.fn();
    expect(() => {
      observeServiceWorkerUpdates(onUpdate)();
    }).not.toThrow();
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
