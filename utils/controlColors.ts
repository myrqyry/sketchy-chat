import { getSliderPalette, relativeContrast } from './sliderColors';

const isHex = (value: string | undefined): value is string =>
  value !== undefined && /^#[0-9a-f]{6}$/i.test(value);

export interface ControlPalette {
  text: string;
  outline: string;
  checkedFill: string;
  checkInk: string;
}

/**
 * Controls must contrast against the actual editor surface, not the theme's
 * decorative border stroke (which can be nearly black on dark themes).
 */
export function getControlPalette(
  surfaceColor: string,
  accentColor?: string,
  preferredText?: string,
  preferredOutline?: string,
): ControlPalette {
  const surface = isHex(surfaceColor) ? surfaceColor : '#1e1e2e';
  const slider = getSliderPalette(surface);
  const text = isHex(preferredText) && relativeContrast(preferredText, surface) >= 4.5
    ? preferredText : (relativeContrast('#f8f8f2', surface) > relativeContrast('#192231', surface)
      ? '#f8f8f2' : '#192231');
  const outline = isHex(preferredOutline) && relativeContrast(preferredOutline, surface) >= 3
    ? preferredOutline : text;
  const checkedFill = isHex(accentColor) && relativeContrast(accentColor, surface) >= 3
    ? accentColor : slider.progress;
  const checkInk = relativeContrast('#000000', checkedFill) >= relativeContrast('#ffffff', checkedFill)
    ? '#000000' : '#ffffff';
  return { text, outline, checkedFill, checkInk };
}
