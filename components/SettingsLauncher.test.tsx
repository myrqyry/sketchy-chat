import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./SketchyUI', () => ({
  SketchyButton: ({ children, onClick, ariaLabel, ariaExpanded, ariaControls, className }: {
    children: React.ReactNode; onClick: () => void; ariaLabel: string;
    ariaExpanded: boolean; ariaControls: string; className?: string;
  }) => (
    <button onClick={onClick} aria-label={ariaLabel}
      aria-expanded={ariaExpanded} aria-controls={ariaControls} className={className}>
      {children}
    </button>
  ),
}));

import { SettingsLauncher } from './SettingsLauncher';

describe('settings launcher in compact/mobile layout', () => {
  it('opens settings on first tap and closes them on second tap', () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const view = render(<SettingsLauncher open={false} onOpen={onOpen} onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open settings' });
    expect(opener.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(opener);
    expect(onOpen).toHaveBeenCalledOnce();
    view.rerender(<SettingsLauncher open onOpen={onOpen} onClose={onClose} />);
    const closer = screen.getByRole('button', { name: 'Close settings' });
    expect(closer.getAttribute('aria-expanded')).toBe('true');
    expect(closer.closest('[data-settings-launcher]')?.className).toContain('sm:hidden');
    fireEvent.click(closer);
    expect(onClose).toHaveBeenCalledOnce();
    view.rerender(<SettingsLauncher open={false} onOpen={onOpen} onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeTruthy();
  });

  it('is omitted when the explicit OBS hidden-settings URL is used', () => {
    const { container } = render(<SettingsLauncher open={false} enabled={false}
      onOpen={vi.fn()} onClose={vi.fn()} />);
    expect(container.querySelector('button')).toBeNull();
  });
});
