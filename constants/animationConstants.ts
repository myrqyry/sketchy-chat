/**
 * Animation configuration constants extracted from `utils/animations.ts`.
 *
 * These values were previously magic numbers scattered across the
 * sketchyEntry and sketchyExit effect registrations. Extracting them
 * makes the animation system tunable from a single location.
 */

// === BASE DURATIONS ===

/** Multiplier applied to all entry animation timelines (before theme and speed). */
export const ENTRY_ANIMATION_BASE_DURATION = 0.45;

/** Multiplier applied to all exit animation timelines (before theme and speed). */
export const EXIT_ANIMATION_BASE_DURATION = 0.35;

// Message entry/exit motion is intentionally tuned directly in utils/animations.ts.
// Keep shared constants here only for continuous boil/performance behavior.

// === BOIL EFFECT ===

export const BOIL_FRAME_PERIOD_BASE = 6;
export const BOIL_ROTATION_RANGE = 10;
export const BOIL_POSITION_RANGE = 5;
export const BOIL_FRAME_DURATION = 0.15;

// === PERFORMANCE ===

export const LOW_FPS_THRESHOLD = 45;
export const RECOVERY_FPS_THRESHOLD = 55;
export const LOW_FPS_TRIGGER_FRAMES = 10;
export const PERF_THROTTLE_FACTOR = 0.8;
export const BOIL_THROTTLE_FACTOR = 0.7;
