import type { PrintMaterial } from '../types';
import type { ThemeColors } from './colors';
import { seededRandom } from './seededRandom';

export const PRINT_MATERIALS: readonly { value: PrintMaterial; label: string; description: string }[] = [
  { value: 'sketch', label: 'Original sketch', description: 'Original Rough.js ink and paper.' },
  { value: 'risograph', label: 'Risograph', description: 'Misregistered second ink plate and halftone dots.' },
  { value: 'linocut', label: 'Linocut', description: 'Carved gouges and broken relief-print edges.' },
  { value: 'cyanotype', label: 'Cyanotype', description: 'Fine blueprint grid and exposure marks.' },
  { value: 'xerox', label: 'Photocopied zine', description: 'Toner flecks, scan streaks and dry edges.' },
  { value: 'collage', label: 'Paper collage', description: 'Layered paper fibers and torn diagonal seams.' },
];
export function normalizePrintMaterial(value: unknown): PrintMaterial {
  return PRINT_MATERIALS.find(item => item.value === value)?.value ?? 'sketch';
}

const MATERIAL_PALETTES: Record<Exclude<PrintMaterial, 'sketch'>, Pick<ThemeColors, 'backgroundColor' | 'strokeColor' | 'textColor' | 'accentColor'>> = {
  risograph: {backgroundColor: '#f4e8d0', strokeColor: '#3b376b', textColor: '#2a2549', accentColor: '#9e3154'},
  linocut: {backgroundColor: '#e9d7b4', strokeColor: '#302a21', textColor: '#241f18', accentColor: '#6b452d'},
  cyanotype: {backgroundColor: '#153d77', strokeColor: '#b5deef', textColor: '#f4f9fc', accentColor: '#d0ebfa'},
  xerox: {backgroundColor: '#e9e8e3', strokeColor: '#343333', textColor: '#1d1d1d', accentColor: '#454545'},
  collage: {backgroundColor: '#f0dbb6', strokeColor: '#65523b', textColor: '#392c21', accentColor: '#82522d'},
};

export function resolveMaterialColors(base: ThemeColors, material: PrintMaterial = 'sketch', usePalette = true, preserveIdentity = false): ThemeColors {
  return material !== 'sketch' && usePalette && !preserveIdentity
    ? {...base, ...MATERIAL_PALETTES[material]}
    : base;
}

const NS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, String(value));
  return el;
}

/** A static, bounded repeat tile follows the canonical paper silhouette.
 * No filter, raster readback, external asset or animation per material.
 * Ink is deliberately translucent; text/emote pixels remain untouched.
 */
export function createMaterialLayer(material: PrintMaterial, path: string, id: string, ink: string, paper: string, seed: number): SVGGElement | null {
  if (material === 'sketch') return null;
  const group = svg('g', {'data-print-material': material, 'pointer-events': 'none'});
  const defs = svg('defs', {});
  const tile = svg('pattern', {id: id + '-tile', patternUnits: 'userSpaceOnUse',
    width: material === 'risograph' ? 7 : 32, height: material === 'risograph' ? 7 : 32});
  const mark = (d: string, stroke: string, width: number, opacity: number) =>
    svg('path', {d, fill: 'none', stroke, 'stroke-width': width, opacity, 'stroke-linecap': 'round'});
  switch (material) {
    case 'risograph':
      tile.append(svg('circle', {cx: 2, cy: 2, r: 1.15, fill: ink, opacity: .36}),
        svg('circle', {cx: 5.5, cy: 5.5, r: .9, fill: '#d75270', opacity: .36}));
      break;
    case 'linocut':
      tile.append(svg('path', {d: 'M-5 8 L17 -2 L8 9 L-3 15 Z M4 25 L31 6 L25 18 L9 29 Z M20 35 L39 20 L34 30 Z', fill: ink, opacity: .29}),
        mark('M0 18 L19 5 M13 32 L31 21', ink, .8, .28));
      break;
    case 'cyanotype':
      tile.append(mark('M0 0H32V32', ink, 1, .3), mark('M0 8H32 M0 16H32 M0 24H32 M8 0V32 M16 0V32 M24 0V32', ink, .45, .17),
        mark('M13 16H19 M16 13V19', ink, 1, .44));
      break;
    case 'xerox':
      for (let i = 0; i < 24; i++) {
        const x = seededRandom(String(seed) + ':x:' + String(i)) * 32;
        const y = seededRandom(String(seed) + ':y:' + String(i)) * 32;
        tile.append(svg('rect', {x, y, width: i % 4 === 0 ? 2.2 : .8, height: .8, fill: ink, opacity: .4}));
      }
      tile.append(mark('M0 12H32 M0 29H32', ink, .65, .22));
      break;
    case 'collage':
      tile.append(mark('M-4 9 L6 6 L13 9 L22 5 L35 8 M-4 26 L10 22 L20 25 L36 21', ink, 1, .19),
        mark('M4 0L3 8 M19 11L17 20 M29 24L27 31', paper, 1.5, .65));
      break;
  }
  defs.append(tile);
  group.append(defs);
  group.append(svg('path', {d: path, fill: 'url(#' + id + '-tile)', 'data-material-surface': '', stroke: 'none'}));
  // Secondary print edges stay inside the canonical shape; no overflow into text or adjacent messages.
  const clip = svg('clipPath', {id: id + '-clip'});
  clip.append(svg('path', {d: path}));
  defs.append(clip);
  const edge = svg('g', {'clip-path': 'url(#' + id + '-clip)', 'data-material-edge': ''});
  if (material === 'risograph') {
    edge.append(svg('path', {d: path, fill: 'none', stroke: '#d75270', 'stroke-width': 5, opacity: .55, transform: 'translate(2 1.5)'}));
  } else {
    const edgeStyle = {
      linocut: { width: 6, dash: '14 2 3 2', opacity: .64 },
      cyanotype: { width: 2.5, dash: '2 3', opacity: .6 },
      xerox: { width: 5, dash: '8 1 2 2 1 3', opacity: .52 },
      collage: { width: 7, dash: '19 3 4 2', opacity: .3 },
    }[material];
    edge.append(svg('path', {d: path, fill: 'none', stroke: ink, 'stroke-width': edgeStyle.width, 'stroke-dasharray': edgeStyle.dash, opacity: edgeStyle.opacity}));
  }
  group.append(edge);
  return group;
}
