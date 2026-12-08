/**
 * Setup script for vtracer-wasm compatibility
 * The vtracer-wasm npm package contains vtracer.wasm but looks for vtracer_bg.wasm
 * This script creates a symlink or copy to fix the mismatch
 */

const fs = require('fs');
const path = require('path');

const WASM_SOURCE = path.join(__dirname, '..', 'node_modules', 'vtracer-wasm', 'vtracer.wasm');
const WASM_DEST = path.join(__dirname, '..', 'node_modules', 'vtracer-wasm', 'vtracer_bg.wasm');

if (!fs.existsSync(WASM_SOURCE)) {
  console.warn('[vtracer-wasm] vtracer.wasm not found at:', WASM_SOURCE);
  process.exit(0);
}

if (fs.existsSync(WASM_DEST)) {
  process.exit(0);
}

try {
  fs.copyFileSync(WASM_SOURCE, WASM_DEST);
  console.log('[vtracer-wasm] Created vtracer_bg.wasm file');
} catch (err) {
  console.warn('[vtracer-wasm] Failed to setup WASM file:', err.message);
}
