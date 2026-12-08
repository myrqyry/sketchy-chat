/**
 * Raster to SVG conversion using vtracer-wasm.
 *
 * vtracer is a Rust/WASM vectorizer by visioncortex. It traces raster
 * images into clean SVG paths with proper colors, curves, and layer
 * stacking — far superior to pixel-boundary contour tracing.
 */

import initWasm, { to_svg } from 'vtracer-wasm';
import wasmAssetUrl from 'vtracer-wasm/vtracer.wasm?url';

let wasmLoaded = false;
let wasmLoadPromise: Promise<void> | null = null;

/** Eager init — call on app start so WASM is ready before first emote */
export function initVtracer(): Promise<void> {
  if (wasmLoadPromise) return wasmLoadPromise;

  wasmLoadPromise = (async () => {
    try {
      // Vite bundles dependencies into JS chunks, so wasm-bindgen's default
      // import.meta.url-relative path points at an HTML 404. Import the real
      // WASM as a URL asset so both dev and production serve correct bytes.
      await initWasm({ module_or_path: wasmAssetUrl });
      wasmLoaded = true;
    } catch (err) {
      wasmLoadPromise = null;
      console.warn('[vtracer] Failed to initialise vtracer-wasm:', err);
      console.warn('[vtracer] Falling back to base64 emotes - users will see standard Twitch emotes');
      throw err;
    }
  })();

  return wasmLoadPromise;
}

// Matches vtracer-wasm@0.1.0's `Config` struct (serde camelCase, no defaults —
// every field is required or `from_value(...).unwrap()` panics at src/lib.rs:61).
// Tuned for emote-quality vectorization:
// - higher colorPrecision/layerDifference preserves shading and gradients
// - lower filterSpeckle keeps small details (eyes, highlights)
// - higher cornerThreshold keeps emote edges sharp
const VT_DEFAULTS = {
  binary: false,
  mode: 'spline',
  hierarchical: 'stacked',
  // The previous aggressive corner/speckle combination triggers a WASM
  // panic in visioncortex::color_clusters::runner even on simple 48px sprites.
  // These settings passed both solid/transparent synthetic inputs in Chromium.
  cornerThreshold: 60,
  lengthThreshold: 2.0,
  maxIterations: 10,
  spliceThreshold: 45,
  filterSpeckle: 1,
  colorPrecision: 6,
  layerDifference: 16,
  pathPrecision: 3,
};

/**
 * Trace an RGBA pixel buffer into an SVG string using vtracer.
 */
export function rasterToSVG(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): string | null {
  if (!wasmLoaded) {
    console.debug('[vtracer] rasterToSVG called but WASM not loaded');
    return null;
  }

  if (width < 32 || height < 32) {
    console.debug('[vtracer] Image too small for vtracer:', width, 'x', height);
    return null;
  }

  try {
    console.debug('[vtracer] Calling to_svg with dimensions:', width, 'x', height);
    const result = to_svg(new Uint8Array(pixels), width, height, VT_DEFAULTS);
    console.debug('[vtracer] to_svg returned, SVG length:', result?.length ?? 0);
    return result;
  } catch (err) {
    console.warn('vtracer to_svg failed:', err);
    return null;
  }
}
