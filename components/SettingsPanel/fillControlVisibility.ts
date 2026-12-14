/** Rough.js 4.6 fill dependencies. DotFiller fixes its angle to zero;
 * ZigZagFiller uses hatch gap, while ZigZagLineFiller uses zigzagOffset.
 * This changes presentation only, never the stored Rough profile. */
export function fillControlVisibility(style: string) {
  const patterned = style !== 'solid';
  return {
    patterned,
    angle: patterned && style !== 'dots',
    gap: patterned,
    dash: style === 'dashed' || style === 'random',
    zigzag: style === 'zigzag-line' || style === 'random',
    multiStrokeFill: patterned && style !== 'dots',
  };
}
