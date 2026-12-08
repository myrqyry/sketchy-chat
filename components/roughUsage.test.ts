import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const PROJECT_ROOT = resolve(__dirname, '..');

const ROUGH_UI_FILES = [
  'components/CanvasScribbleBox.tsx',
  'components/ConnectionStatus.tsx',
  'components/PerformanceStats.tsx',
  'components/SketchyUI.tsx',
] as const;

describe('Rough.js usage', () => {
  it('keeps active UI/status Rough.js fills sketchy by default', () => {
    const solidFillUsages = ROUGH_UI_FILES.flatMap((filePath) => {
      const source = readFileSync(resolve(PROJECT_ROOT, filePath), 'utf8');
      return source
        .split('\n')
        .map((line, index) => ({ filePath, line, lineNumber: index + 1 }))
        .filter(({ line }) => line.includes("fillStyle: 'solid'"));
    });

    expect(solidFillUsages).toEqual([]);
  });
});
