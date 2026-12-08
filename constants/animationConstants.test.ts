import { describe, it, expect } from 'vitest';

describe('animationConstants', () => {
  it('exports entry animation base duration of 0.45', async () => {
    const mod = await import('../constants/animationConstants');
    expect(mod.ENTRY_ANIMATION_BASE_DURATION).toBe(0.45);
  });

  it('exports exit animation base duration of 0.35', async () => {
    const mod = await import('../constants/animationConstants');
    expect(mod.EXIT_ANIMATION_BASE_DURATION).toBe(0.35);
  });

  it('keeps per-preset message motion out of the shared constants surface', async () => {
    const mod = await import('../constants/animationConstants');
    expect('BOUNCY_PAPER_START_X' in mod).toBe(false);
    expect('POP_START_SCALE' in mod).toBe(false);
    expect('DROP_DIST_PAPER' in mod).toBe(false);
  });

  it('exports boil/performance configuration values', async () => {
    const mod = await import('../constants/animationConstants');
    expect(mod.BOIL_FRAME_PERIOD_BASE).toBe(6);
    expect(mod.BOIL_ROTATION_RANGE).toBe(10);
    expect(mod.BOIL_POSITION_RANGE).toBe(5);
    expect(mod.LOW_FPS_THRESHOLD).toBe(45);
    expect(mod.RECOVERY_FPS_THRESHOLD).toBe(55);
    expect(mod.PERF_THROTTLE_FACTOR).toBe(0.8);
  });
});
