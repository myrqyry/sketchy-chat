import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_SETTINGS } from './constants';

vi.mock('../../src/theme/ThemeSwitcher', () => ({ ThemeSwitcher: () => <div /> }));
vi.mock('../ScribbleBox', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../SketchyUI', () => ({
  SketchyButton: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) =>
    <button onClick={onClick}>{children}</button>,
}));
vi.mock('./BasicTab', () => ({ BasicTab: () => <div>Basic stub</div> }));
vi.mock('./SketchTab', () => ({ SketchTab: () => <div>Sketch stub</div> }));
vi.mock('./AnimationTab', () => ({ AnimationTab: () => <div>Animation stub</div> }));
vi.mock('./TriggersTab', () => ({ TriggersTab: () => <div>Triggers stub</div> }));
vi.mock('./PremiumTab', () => ({ PremiumTab: () => <div>Premium stub</div> }));
vi.mock('../RoughSvgWorkbench', () => ({ RoughSvgWorkbench: () => <div data-testid="svg-lab-content">SVG Lab workspace</div> }));

import { SettingsPanel } from './index';

describe('SVG Lab navigation', () => {
  it('exposes the SVG tool inside Sketchy Chat settings without changing live chat settings', () => {
    const setSettings = vi.fn();
    render(
      <SettingsPanel
        settings={{ ...DEFAULT_SETTINGS }}
        setSettings={setSettings}
        connected={false}
        onConnect={vi.fn()}
        onDisconnect={vi.fn()}
        onClose={vi.fn()}
        messageCount={0}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /SVG Lab/i }));
    expect(screen.getByTestId('svg-lab-content')).not.toBeNull();
    expect(setSettings).not.toHaveBeenCalled();
  });
});
