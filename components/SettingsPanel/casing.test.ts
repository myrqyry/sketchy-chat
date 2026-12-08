import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

describe('Sketchy Chat readable UI labels', () => {
  const files = [
    'components/SettingsPanel/index.tsx',
    'components/SettingsPanel/PanelPrimitives.tsx',
    'components/SettingsPanel/BasicTab.tsx',
    'components/SettingsPanel/SketchTab.tsx',
    'components/SettingsPanel/AnimationTab.tsx',
    'components/SettingsPanel/TriggersTab.tsx',
    'components/ConnectionStatus.tsx',
    'components/ChatMessageItem.tsx',
    'components/SettingsLauncher.tsx',
    'App.tsx',
  ];

  it.each(files)('%s does not force all caps onto displayed text', path => {
    const source = read(path);
    expect(source, path).not.toMatch(/\buppercase\b|\.toUpperCase\(\)/);
  });

  it('uses normal-case headings and actions rather than shouty display strings', () => {
    const settings = read('components/SettingsPanel/index.tsx');
    for (const label of ['Sketchy Chat', 'Reset Style', 'Cancel', 'Apply', 'Close']) {
      expect(settings).toContain(label);
    }
    expect(settings).not.toContain('SKETCHYCHAT');
    const basic = read('components/SettingsPanel/BasicTab.tsx');
    expect(basic).toContain('Connect');
    expect(basic).toContain('Disconnect');
    const trigger = read('components/SettingsPanel/TriggersTab.tsx');
    expect(trigger).toContain('Auto-highlight @mentions');
    expect(trigger).toContain('Right-to-left reveal');
    expect(trigger).toContain('+ Add rule');
    const launcher=read('components/SettingsLauncher.tsx');
    expect(launcher).toContain("' Settings'");
    expect(launcher).toContain("' Close'");
  });

  it('keeps technical acronym casing intact', () => {
    const settings = read('components/SettingsPanel/index.tsx');
    expect(settings).toContain('SVG Lab');
    const basic = read('components/SettingsPanel/BasicTab.tsx');
    expect(basic).toContain('OBS URL');
  });
});
