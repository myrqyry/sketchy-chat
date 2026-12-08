import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Sketch Style responsive sidebar layout', () => {
  const settings = readFileSync('components/SettingsPanel/index.tsx', 'utf8');
  const tab = readFileSync('components/SettingsPanel/SketchTab.tsx', 'utf8');
  const styles = readFileSync('src/styles.css', 'utf8');

  it('uses its actual settings panel width as the breakpoint reference', () => {
    expect(settings).toMatch(/sketch-settings-scroll[^"`]*@container/);
    expect(tab).toMatch(/data-sketch-style-layout/);
    expect(tab).toMatch(/@min-\[900px\]:grid-cols-12/);
    expect(tab).not.toMatch(/\b(?:sm|md|lg):grid-cols-(?:2|3|4|12)\b/);
    expect(tab).not.toMatch(/\blg:col-span-/);
  });

  it('draws on shared editor spacing tokens instead of viewport grid gaps', () => {
    expect(styles).toContain('--settings-section-gap:');
    expect(styles).toContain('--settings-control-gap:');
    expect(styles).toContain('.sketch-style-layout');
    expect(styles).toContain('.sketch-style-control-grid');
    expect(tab).toContain('sketch-style-control-grid');
  });
});
