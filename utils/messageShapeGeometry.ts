/**
 * Canonical message-shape geometry shared by SVG and canvas renderers.
 *
 * Rough.js supplies the hand-drawn stroke variation. These helpers keep the
 * underlying silhouette consistent across renderers while allowing Rounded
 * cards to have a subtle deterministic handmade asymmetry.
 */

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const seededCornerVariation = (seed: number, salt: number): number =>
  Math.sin((seed + 1) * 0.017 + salt * 1.913);

export const buildRoundedMessagePath = (
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 0
): string => {
  const minDim = Math.max(1, Math.min(w, h));

  // Deliberately softer than the old 12% radius. Keep it bounded so compact
  // chat cards stay pillowy without turning into capsules.
  const baseRadius = clamp(minDim * 0.19, 14, 34);
  const wobble = Math.min(3.25, baseRadius * 0.12);

  const corner = (salt: number) =>
    clamp(baseRadius + seededCornerVariation(seed, salt) * wobble, 10, minDim * 0.28);

  const tl = corner(1);
  const tr = corner(2);
  const br = corner(3);
  const bl = corner(4);

  // Tiny deterministic control-point offsets keep the silhouette from looking
  // like a CSS rounded rectangle while remaining stable for a given Rough seed.
  const nudge = (salt: number) => seededCornerVariation(seed, salt) * Math.min(2.5, wobble);
  const nt = nudge(11);
  const nr = nudge(12);
  const nb = nudge(13);
  const nl = nudge(14);

  return [
    `M ${String(x + tl)} ${String(y + nt)}`,
    `L ${String(x + w - tr)} ${String(y + nt * 0.35)}`,
    `Q ${String(x + w + nr * 0.2)} ${String(y)} ${String(x + w + nr * 0.15)} ${String(y + tr)}`,
    `L ${String(x + w - nr * 0.2)} ${String(y + h - br)}`,
    `Q ${String(x + w)} ${String(y + h + nb * 0.15)} ${String(x + w - br)} ${String(y + h + nb * 0.2)}`,
    `L ${String(x + bl)} ${String(y + h + nb * 0.3)}`,
    `Q ${String(x - nl * 0.15)} ${String(y + h)} ${String(x - nl * 0.2)} ${String(y + h - bl)}`,
    `L ${String(x + nl * 0.2)} ${String(y + tl)}`,
    `Q ${String(x)} ${String(y - nt * 0.15)} ${String(x + tl)} ${String(y + nt)}`,
    'Z',
  ].join(' ');
};

// All expressive shapes enclose a readable rectangular text region.
// Each uses the same path in SVG and Canvas renderers; Rough.js varies
// stroke texture rather than the actual content boundary.
const buildPath = (
  x: number, y: number, w: number, h: number,
  segments: ReadonlyArray<readonly [string, ...number[]]>
): string => {
  const renderPoint = (u: number, v: number) => (x + w * u) + ' ' + (y + h * v);
  return segments.map(([command, ...coords]) => {
    const points: string[] = [];
    for (let i = 0; i < coords.length; i += 2) points.push(renderPoint(coords[i], coords[i + 1]));
    return command + (points.length ? ' ' + points.join(' ') : '');
  }).join(' ') + ' Z';
};

// Oval-inspired speech balloon with fuller shoulders than a mathematical
// ellipse, so the same shape works for two-word and multi-line messages.
export const buildEllipseMessagePath = (
  x: number, y: number, w: number, h: number
): string => buildPath(x, y, w, h, [
  ['M', .12, .05],
  ['C', .03, .05, 0, .26, 0, .5],
  ['C', 0, .74, .03, .95, .12, .95],
  ['Q', .5, 1, .88, .95],
  ['C', .97, .95, 1, .74, 1, .5],
  ['C', 1, .26, .97, .05, .88, .05],
  ['Q', .5, 0, .12, .05],
]);

// Gem silhouette: pointed side facets with a broad top/bottom surface.
// A literal four-vertex diamond cannot accommodate a normal text block.
export const buildGemMessagePath = (
  x: number, y: number, w: number, h: number
): string => buildPath(x, y, w, h, [
  ['M', .07, .06],
  ['L', .93, .06],
  ['Q', .95, .07, .965, .23],
  ['L', 1, .5],
  ['L', .965, .77],
  ['Q', .95, .93, .93, .94],
  ['L', .07, .94],
  ['Q', .05, .93, .035, .77],
  ['L', 0, .5],
  ['L', .035, .23],
  ['Q', .05, .07, .07, .06],
]);

// An arched speech panel, not a 270-degree sector that leaves text outside
// the actual filled path.
export const buildArcMessagePath = (
  x: number, y: number, w: number, h: number
): string => buildPath(x, y, w, h, [
  ['M', .025, .18],
  ['Q', .5, -.18, .975, .18],
  ['L', .98, .85],
  ['Q', .5, 1, .02, .85],
]);

// Scalloped cloud border with a broad content-safe center; curve extents are
// bounded rather than becoming narrower as the message height increases.
export const buildCloudMessagePath = (
  x: number, y: number, w: number, h: number
): string => buildPath(x, y, w, h, [
  ['M', .10, .15],
  ['Q', .06, .02, .22, .07],
  ['Q', .33, 0, .43, .08],
  ['Q', .54, 0, .64, .08],
  ['Q', .80, 0, .90, .13],
  ['Q', 1, .20, .94, .36],
  ['Q', 1, .50, .94, .65],
  ['Q', 1, .84, .88, .89],
  ['Q', .77, 1, .63, .92],
  ['Q', .50, 1, .37, .92],
  ['Q', .22, 1, .13, .86],
  ['Q', 0, .80, .06, .64],
  ['Q', 0, .48, .06, .34],
  ['Q', 0, .19, .10, .15],
]);
