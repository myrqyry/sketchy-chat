import React from 'react';
import { SketchyButton } from './SketchyUI';

interface Props {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  enabled?: boolean;
}

/**
 * Desktop editing already has an in-panel Close button. On mobile the
 * launcher stays reachable while editing so a second tap closes the pane.
 */
export const SettingsLauncher: React.FC<Props> = ({
  open, onOpen, onClose, enabled = true,
}) => {
  if (!enabled) return null;

  return (
    <div
      data-settings-launcher
      data-settings-open={open?'true':'false'}
      className={open
        ? 'fixed top-3 right-3 z-50 pointer-events-auto sm:hidden'
        : 'fixed left-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:bottom-auto sm:left-auto sm:top-4 sm:right-4 z-40 pointer-events-auto'}
      title={open ? 'Close settings' : 'Open settings'}
    >
      <SketchyButton
        onClick={open ? onClose : onOpen}
        variant="default"
        size="md"
        className="min-h-11 min-w-11"
        ariaLabel={open ? 'Close settings' : 'Open settings'}
        ariaControls="sketchy-settings-sidebar"
        ariaExpanded={open}
      >
        <span aria-hidden="true">{open ? '✕' : '⚙️'}</span>
        {open ? ' Close' : ' Settings'}
      </SketchyButton>
    </div>
  );
};
