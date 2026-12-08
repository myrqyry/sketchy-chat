import { describe, expect, it } from 'vitest';
import { normalizeRustorizerTrace, needsDetailTrace } from './rustorizerGeometry';

const svg = (body: string, viewBox = '0 0 480 480') =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + viewBox + '">' + body + '</svg>';

describe('Rustorizer emote geometry', () => {
  it('flattens inherited pigment and scales coordinates to the actual tracing pixels', () => {
    const input = svg('<g fill="#aabbcc" fill-rule="evenodd"><path d="M120 60 l-10 30 c10 20 30 40 50 60z"/><path d="M0 0h20v30z"/><path d="M12 24L36 48Z"/></g>');
    const result = normalizeRustorizerTrace(input, 48, 48);
    expect(result).not.toBeNull();
    const doc = new DOMParser().parseFromString(result!, 'image/svg+xml');
    const path = doc.querySelector('path')!;
    expect(path.getAttribute('fill')).toBe('#aabbcc');
    expect(path.getAttribute('fill-rule')).toBe('evenodd');
    expect(path.getAttribute('d')).toBe('M 12 6 l -1 3 c 1 2 3 4 5 6 z');
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 48 48');
  });

  it('rejects sparse, complex, malformed and unsupported traces instead of misrendering them', () => {
    const path = '<path fill="#000000" d="M0 0L40 40Z"/>';
    expect(normalizeRustorizerTrace(svg(path), 48, 48)).toBeNull();
    expect(normalizeRustorizerTrace(svg(path.repeat(49)), 48, 48)).toBeNull();
    expect(normalizeRustorizerTrace(svg(path.repeat(3), '0 0 480 240'), 48, 48)).toBeNull();
    expect(normalizeRustorizerTrace(svg(path.repeat(3) + '<image href="https://example.com/a.png"/>'), 48, 48)).toBeNull();
    expect(normalizeRustorizerTrace(svg('<g transform="translate(3)" fill="#000000">' + path.repeat(3) + '</g>'), 48, 48)).toBeNull();
    expect(normalizeRustorizerTrace(svg('<path fill="#000000" d="M1 2A3 4 0 0 1 5 6"/>'.repeat(3)), 48, 48)).toBeNull();
  });

  it('only requests rescue for absent or sparse paths', () => {
    expect(needsDetailTrace(null)).toBe(true);
    expect(needsDetailTrace(svg('<path d="M0 0Z"/>'))).toBe(true);
    expect(needsDetailTrace(svg('<path d="M0 0Z"/>'.repeat(3)))).toBe(false);
  });
});
