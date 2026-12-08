import { describe, it, expect } from 'vitest';
import { parseFillDashPattern } from './roughFillDash';

describe('message fill-dash pattern', () => {
  it('parses even-length positive dash/gap sequences', () => {
    expect(parseFillDashPattern('4, 2, 1, 3')).toEqual([4,2,1,3]);
    expect(parseFillDashPattern('')).toEqual([]);
    expect(parseFillDashPattern('1.5 3.2')).toEqual([1.5,3.2]);
  });
  it('rejects nonfinite, negative, oversized and incomplete patterns', () => {
    for (const invalid of ['1', '1, 0', '-1, 2', 'a, 2', '1, Infinity', '1, 999', '1,2,3']) {
      expect(parseFillDashPattern(invalid)).toBeNull();
    }
  });
});
