import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PanelSection } from './PanelPrimitives';
import { ThemeSwitcher } from '../../src/theme/ThemeSwitcher';
import { getSliderPalette, relativeContrast } from '../../utils/sliderColors';

vi.mock('../../src/theme/useTheme', () => ({
  useTheme: () => ({
    activeTheme: { id: 'dracula', name: 'Dracula' },
    activeVariation: 'Default',
    activeAccent: 'Purple',
    materialYouSourceColor: '#8B5CF6',
    handleThemeSelection: vi.fn(),
    cycleAccentColor: vi.fn(),
    setMaterialYouSourceColor: vi.fn(),
    availableThemes: [{ id: 'dracula', name: 'Dracula' }],
  }),
}));

describe('SketchyChat settings visual language', () => {
  it('uses one legible display face for settings section headings', () => {
    render(<PanelSection title="Text & Readability"><p>Example</p></PanelSection>);
    expect(screen.getByText('Text & Readability').className).toContain('sketch-panel-heading');
  });

  it('offers a sketch-styled theme control while retaining its accessible toggle', () => {
    render(<ThemeSwitcher showLabel={false} sketchy />);
    const button = screen.getByRole('button', { name: /current theme/i });
    expect(button.className).toContain('sketch-theme-trigger');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.querySelector('[data-theme-switcher-chevron]')).not.toBeNull();
  });

  it('uses readable theme accents for slider progress without losing contrast', () => {
    const bg = '#282130';
    const accent = '#bbaaf5';
    const palette = getSliderPalette(bg, accent);
    expect(palette.progress).toBe(accent);
    expect(relativeContrast(palette.progress, bg)).toBeGreaterThanOrEqual(4);
    expect(relativeContrast(palette.progress, palette.track)).toBeGreaterThanOrEqual(1.5);
    // Dracula's actual settings surface is lighter than its background.
    const onSurface = getSliderPalette('#44475a', '#bd93f9');
    expect(onSurface.progress).toBe('#bd93f9');
    expect(relativeContrast(onSurface.progress, '#44475a')).toBeGreaterThanOrEqual(3);
  });
});
