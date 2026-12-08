import wasmUrl from '../vendor/rustorizer/rustorizer.wasm?url';
import { normalizeRustorizerTrace } from './rustorizerGeometry';
import { createConversionQueue } from './conversionQueue';

interface Pending { resolve: (svg: string | null) => void; timer: ReturnType<typeof setTimeout>; width: number; height: number }
const pending = new Map<number, Pending>();
let worker: Worker | null = null;
let nextId = 0;
let inFlight = 0;
const MAX_PENDING = 4;
const MAX_DIMENSION = 128;
const WORKER_RETRY_MS = 30_000;
let retryWorkerAfter = 0;

function resetWorker(): void {
  retryWorkerAfter = Date.now() + WORKER_RETRY_MS;
  worker?.terminate();
  worker = null;
  for (const job of pending.values()) {
    clearTimeout(job.timer);
    job.resolve(null);
  }
  pending.clear();
}

function getWorker(): Worker {
  if (worker) return worker;
  const created = new Worker(new URL('../vendor/rustorizer/worker.js', import.meta.url), { type: 'module' });
  worker = created;
  created.onmessage = ({ data }: MessageEvent<{ id: number; result?: { document?: { svg?: unknown } } }>) => {
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    clearTimeout(job.timer);
    const svg = data.result?.document?.svg;
    try {
      job.resolve(typeof svg === 'string' ? normalizeRustorizerTrace(svg, job.width, job.height) : null);
    } catch {
      job.resolve(null);
    }
  };
  const onFailure = () => {
    if (worker === created) resetWorker();
  };
  created.onerror = onFailure;
  created.onmessageerror = onFailure;
  return created;
}

/** Optional local detail rescue; bounded, asynchronous, no change to VTracer fallback. */
async function runTrace(
  pixels: Uint8ClampedArray | Uint8Array, width: number, height: number,
): Promise<string | null> {
  if (typeof Worker === 'undefined' || width < 1 || height < 1 ||
      width > MAX_DIMENSION || height > MAX_DIMENSION || pixels.length !== width * height * 4 ||
      inFlight >= MAX_PENDING || Date.now() < retryWorkerAfter) return null;
  inFlight++;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
    const blob = await new Promise<Blob | null>(resolve => { canvas.toBlob(resolve, 'image/png'); });
    if (!blob) return null;
    const image = await blob.arrayBuffer();
    // Another queued encode may have observed a worker failure while this
    // canvas was being encoded. Do not start another worker during backoff.
    if (Date.now() < retryWorkerAfter) return null;
    let active: Worker;
    try {
      active = getWorker();
    } catch {
      resetWorker();
      return null;
    }
    const id = ++nextId;
    return await new Promise<string | null>(resolve => {
      const timer = setTimeout(resetWorker, 2000);
      pending.set(id, { resolve, timer, width, height });
      try {
        active.postMessage({
          id, op: 'vectorize', image, wasmUrl,
          payload: { max_colors: 8, min_area: 20, emit_circle_primitives: false, gradient_fit: 'off' },
        }, [image]);
      } catch {
        resetWorker();
      }
    });
  } catch {
    return null;
  } finally {
    inFlight--;
  }
}

type Pixels = Uint8ClampedArray | Uint8Array;
type Trace = (pixels: Pixels, width: number, height: number) => Promise<string | null>;

/** Exact pixel identity, independent of ink seed, roughness, or fill settings.
 * Bound memory and coalesce simultaneous requests; never cache failed traces. */
export function createTraceCache(capacity: number) {
  const entries = new Map<string, Promise<string | null>>();
  return (pixels: Pixels, width: number, height: number, trace: Trace): Promise<string | null> => {
    let key = String(width) + 'x' + String(height) + ':';
    for (let i = 0; i < pixels.length; i += 8192) {
      key += String.fromCharCode(...pixels.subarray(i, i + 8192));
    }
    const existing = entries.get(key);
    if (existing) {
      entries.delete(key);
      entries.set(key, existing);
      return existing;
    }
    const result = trace(pixels, width, height).catch(() => null).then(value => {
      if (value === null && entries.get(key) === result) entries.delete(key);
      return value;
    });
    entries.set(key, result);
    if (entries.size > capacity) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) entries.delete(oldest);
    }
    return result;
  };
}

const cachedTrace = createTraceCache(32);
// Frame batches must wait for detail recovery rather than silently skipping it.
const detailQueue = createConversionQueue(2, 16);
export function traceRustorizer(pixels: Pixels, width: number, height: number): Promise<string | null> {
  if (typeof Worker === 'undefined' || width < 1 || height < 1 ||
      width > MAX_DIMENSION || height > MAX_DIMENSION || pixels.length !== width * height * 4) {
    return Promise.resolve(null);
  }
  return cachedTrace(pixels, width, height, (data,w,h) => detailQueue.submit(()=>runTrace(data,w,h)) ?? Promise.resolve(null));
}
