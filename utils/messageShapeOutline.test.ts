import { describe, expect, it } from 'vitest';
import rough from 'roughjs';
import type { MessageShape } from '../types';
import { buildContinuousMessageOutline } from './messageShapeOutline';

const shapes: MessageShape[] = ['rectangle', 'rounded', 'ellipse', 'diamond', 'cloud', 'arc'];

describe('continuous sketch message outlines', () => {
  it.each(shapes)('%s draws one uninterrupted outline rather than separate strokes per path command', shape => {
    const generator = rough.generator();
    const drawable = buildContinuousMessageOutline(generator, 320, 180, {
      stroke: '#eeeeee',
      strokeWidth: 3,
      roughness: 2,
      bowing: 1,
      seed: 177,
    }, shape, 8);
    const outlineSets = drawable.sets.filter(set => set.type === 'path');
    expect(outlineSets).toHaveLength(1);
    // Rough.js usually does two *continuous* ink passes; never one independent
    // stroke for every SVG L/Q/C path segment.
    expect(outlineSets[0].ops.filter(op => op.op === 'move').length).toBeLessThanOrEqual(2);
    expect(outlineSets[0].ops.filter(op => op.op === 'bcurveTo').length).toBeGreaterThan(8);
  });

  it('is deterministic per seed and still responds to hand-drawn variation', () => {
    const generator = rough.generator();
    const make = (seed: number) =>
      buildContinuousMessageOutline(generator, 320, 180, {
        stroke: '#eee', roughness: 2, seed, strokeWidth: 3,
      }, 'rounded', 8);
    expect(make(42)).toEqual(make(42));
    expect(make(42)).not.toEqual(make(43));
  });
});
