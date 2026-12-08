import { describe, it, expect } from 'vitest';
import { seededRandom } from '../utils/seededRandom';

describe('seededRandom', () => {
  it('returns a number between 0 and 1', () => {
    for (let i = 0; i < 100; i++) {
      const value = seededRandom(String(i));
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('returns the same value for the same seed', () => {
    expect(seededRandom('hello')).toBe(seededRandom('hello'));
    expect(seededRandom('world')).toBe(seededRandom('world'));
  });

  it('returns different values for different seeds', () => {
    expect(seededRandom('hello')).not.toBe(seededRandom('world'));
  });

  it('handles empty string seed', () => {
    const value = seededRandom('');
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });

  it('is deterministic across calls', () => {
    const first = seededRandom('test-seed');
    const second = seededRandom('test-seed');
    expect(first).toBe(second);
  });
});
