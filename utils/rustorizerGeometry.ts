const NS = 'http://www.w3.org/2000/svg';
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
const PAINT = /^#[\da-f]{6}$/i;
const MAX_PATHS = 48;

export function needsDetailTrace(svg: string | null): boolean {
  if (svg === null || svg === '') return true;
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  return !!doc.querySelector('parsererror') || doc.querySelectorAll('path[d]').length <= 2;
}

/** The pinned engine emits tenths-of-pixel coordinates and inherited pigment.
 * Flatten only its supported, flat-color path subset. Reject anything else. */
export function normalizeRustorizerTrace(svg: string, width: number, height: number): string | null {
  if (svg.length > 64_000 || width <= 0 || height <= 0) return null;
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (doc.querySelector('parsererror') || root.localName !== 'svg' || root.namespaceURI !== NS) return null;
  const box = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (box.length !== 4 || box[0] !== 0 || box[1] !== 0 || box[2] !== width * 10 || box[3] !== height * 10) return null;
  const paths = Array.from(root.querySelectorAll('path'));
  if (paths.length < 3 || paths.length > MAX_PATHS) return null;
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (!['svg', 'g', 'path'].includes(node.localName) || node.namespaceURI !== NS ||
        Array.from(node.attributes).some(a => !['xmlns','width','height','viewBox','id','fill','fill-rule','d'].includes(a.name))) return null;
  }
  const out = doc.createElementNS(NS, 'svg');
  out.setAttribute('width', String(width));
  out.setAttribute('height', String(height));
  out.setAttribute('viewBox', '0 0 ' + String(width) + ' ' + String(height));
  for (const path of paths) {
    const d = path.getAttribute('d') ?? '';
    if (!d || !/^[Mm]/.test(d) || d.replace(NUMBER, '').replace(/[MmLlHhVvCcSsQqTtZz\s,]/g, '')) return null;
    let fill: string | null = null;
    let fillRule: string | null = null;
    for (let node: Element | null = path; node; node = node.parentElement) {
      fill ??= node.getAttribute('fill');
      fillRule ??= node.getAttribute('fill-rule');
    }
    if (fill === null || !PAINT.test(fill) || (fillRule !== null && !['evenodd', 'nonzero'].includes(fillRule))) return null;
    const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi);
    if (!tokens) return null;
    const coords = tokens.map(token => /^[a-z]$/i.test(token) ? token : String(Number(token) / 10));
    if (coords.some(token => !/^[a-z]$/i.test(token) && !Number.isFinite(Number(token)))) return null;
    const flat = doc.createElementNS(NS, 'path');
    flat.setAttribute('d', coords.join(' '));
    flat.setAttribute('fill', fill);
    if (fillRule !== null) flat.setAttribute('fill-rule', fillRule);
    out.appendChild(flat);
  }
  return new XMLSerializer().serializeToString(out);
}
