import { describe, expect, it } from 'vitest';
import { NOTO_SVG_ROUGH_PRESET, convertSvgToRoughMarkup, normalizeExportedRoughSvg, sanitizeSvgMarkup } from './roughSvg';

describe('rough SVG source utilities', () => {
  it('preserves multicolor SVG paths and local gradients while stripping executable content', () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" onload="alert(1)">
      <defs><linearGradient id="shine"><stop offset="0" stop-color="#ff0"/></linearGradient></defs>
      <path fill="url(#shine)" d="M1 1h20v20z" onclick="alert(1)"/>
      <script>alert(1)</script>
      <image href="https://example.com/tracker.png"/>
    </svg>`;
    const cleaned = sanitizeSvgMarkup(source);
    expect(cleaned).toContain('linearGradient');
    expect(cleaned).toContain('url(#shine)');
    expect(cleaned).toContain('M1 1h20v20z');
    expect(cleaned).not.toMatch(/onload|onclick|<script|example\.com/);
  });

  it('rejects non-SVG input and dangerously large uploads', () => {
    expect(() => sanitizeSvgMarkup('<div>Not SVG</div>')).toThrow(/SVG/i);
    expect(() => sanitizeSvgMarkup('<svg></svg>' + ' '.repeat(600_000))).toThrow(/too large/i);
  });

  it('resolves rough CSS fill variables without losing the SVG document', () => {
    const input = '<svg xmlns="http://www.w3.org/2000/svg" style="--rrf-fill-color: #bada55; --rrf-fill-opacity: .7"><path fill="var(--rrf-fill-color)" stroke-opacity="var(--rrf-fill-opacity)" d="M0 0L10 10"/></svg>';
    const result = normalizeExportedRoughSvg(input);
    expect(result).toContain('fill="#bada55"');
    expect(result).toContain('stroke-opacity="0.7"');
    expect(result).toContain('M0 0L10 10');
    expect(result).not.toContain('var(--rrf');
  });

  it('reproduces the actual Noto Emoji rough defaults', () => {
    expect(NOTO_SVG_ROUGH_PRESET).toMatchObject({
      roughness: 1, bowing: 3, seed: 0, fillStyle: 'hachure',
      fillWeight: 1.5, hachureAngle: -41, hachureGap: 1,
      curveStepCount: 20, curveFitting: 0.55,
      preserveVertices: true,
    });
  });
});

describe('convertSvgToRoughMarkup', () => {
  it('turns vector shapes into actual Rough.js paths, preserving dimensions and transforms', () => {
    const input = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><g transform="translate(5 4)"><rect x="1" y="2" width="25" height="12" fill="#ffcc00"/><circle cx="50" cy="20" r="8" fill="#e94c65"/></g></svg>';
    const converted = convertSvgToRoughMarkup(input, { ...NOTO_SVG_ROUGH_PRESET, seed: 2 });
    const doc = new DOMParser().parseFromString(converted, 'image/svg+xml');
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 100 50');
    expect(doc.querySelector('g[transform="translate(5 4)"]')).not.toBeNull();
    expect(doc.querySelectorAll('path').length).toBeGreaterThan(2);
    expect(converted).toContain('#ffcc00');
    expect(converted).toContain('#e94c65');
    expect(converted).not.toContain('<script');
  });

  it('keeps gradients and does not allow unsafe external refs or event handlers in exported markup', () => {
    const input = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient></defs><path d="M1 1h8v8z" fill="url(#g)" onload="alert(1)"/><script>alert(1)</script></svg>';
    const output = convertSvgToRoughMarkup(input);
    expect(output).toContain('linearGradient');
    expect(output).toContain('url(#g)');
    expect(output).not.toMatch(/onload|<script/);
  });
});
