import { describe, expect, it } from 'vitest';
import { getControlPalette } from './controlColors';
import { relativeContrast } from './sliderColors';

describe('legible editor controls', () => {
  it.each([
    ['#1e1e2e','#cba6f7','#cdd6f4','#11111b'],
    ['#282a36','#bd93f9','#f8f8f2','#191a21'],
    ['#f9f6ef','#184a79','#303030','#d0d0d0'],
    ['#ffffff','#88aabb','#1a1a2e','#eeeeee'],
    ['#080b12','#11111b','#222222','#11111b'],
  ])('checkbox palettes meet contrast on %s', (surface,accent,text,stroke) => {
    const palette=getControlPalette(surface,accent,text,stroke);
    expect(relativeContrast(palette.outline,surface)).toBeGreaterThanOrEqual(3);
    expect(relativeContrast(palette.checkedFill,surface)).toBeGreaterThanOrEqual(3);
    expect(relativeContrast(palette.checkInk,palette.checkedFill)).toBeGreaterThanOrEqual(4.5);
    expect(relativeContrast(palette.text,surface)).toBeGreaterThanOrEqual(4.5);
  });
});
