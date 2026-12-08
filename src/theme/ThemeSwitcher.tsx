import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from './useTheme';
import { SketchyCard } from '../../components/SketchyCard';

function PaintBrushIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18.5 3.5a2.1 2.1 0 0 1 3 3L12 16l-4 1 1-4 9.5-9.5Z" />
      <path d="M4 20c2.5 0 4-1 4-3.2 0-1.5-1.2-2.8-2.8-2.8C3.6 14 3 15.2 3 16.3 3 17.8 2 19 1 20h3Z" />
    </svg>
  );
}

function ChevronDownIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg data-theme-switcher-chevron className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.2 7.4 7.3 10.6 9.8 12.8 12.3 10.7 15.9 7.3" />
      <path d="M4.9 8.4 9.9 13.5 15.5 8.1" opacity=".4" />
    </svg>
  );
}

function ColorPaletteIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22a10 10 0 1 1 10-10c0 1.66-1.34 3-3 3h-1.8c-.9 0-1.6.72-1.6 1.6 0 .42.17.83.47 1.13.3.3.47.7.47 1.12 0 1.74-1.8 3.15-4.54 3.15Z" />
      <circle cx="7.5" cy="10.5" r="1" />
      <circle cx="10.5" cy="7.5" r="1" />
      <circle cx="14.5" cy="7.5" r="1" />
      <circle cx="16.5" cy="11.5" r="1" />
    </svg>
  );
}

export interface ThemeSwitcherProps {
  align?: 'left' | 'right';
  showLabel?: boolean;
  className?: string;
  sketchy?: boolean;
}

export function ThemeSwitcher({ align = 'right', showLabel = true, className = '', sketchy = false }: ThemeSwitcherProps) {
  const {
    activeTheme,
    activeVariation,
    activeAccent,
    materialYouSourceColor,
    handleThemeSelection,
    cycleAccentColor,
    setMaterialYouSourceColor,
    availableThemes,
  } = useTheme();

  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setIsOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => { document.removeEventListener('mousedown', handleClickOutside); };
  }, []);

  const buttonText = activeTheme.generative ? 'Material You' : `${activeTheme.name} - ${activeVariation}`;

  function handleRightClick(event: React.MouseEvent) {
    event.preventDefault();
    if (!activeTheme.generative) cycleAccentColor();
  }

  function handlePaletteClick(event: React.MouseEvent) {
    event.stopPropagation();
    colorInputRef.current?.click();
  }

  const rootStyle = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  const surfaceColor = rootStyle?.getPropertyValue('--color-surface').trim()
    || rootStyle?.getPropertyValue('--color-background').trim()
    || '#25222A';
  const borderColor = rootStyle?.getPropertyValue('--color-border').trim() || '#8b8b9e';

  return (
    <div className={`relative ${className}`} ref={wrapperRef}>
      <button
        type="button"
        onClick={() => { setIsOpen((open) => !open); }}
        onContextMenu={handleRightClick}
        className={sketchy
          ? 'sketch-theme-trigger flex items-center gap-1 bg-transparent px-1.5 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current'
          : 'flex items-center gap-2 bg-transparent py-2 px-3 text-sm text-[var(--color-on-surface-tertiary)] hover:text-[var(--color-on-surface)] rounded-full transition-colors cursor-pointer hover:bg-[var(--color-surface-hover)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[var(--color-background)] focus:ring-[var(--color-primary)]'}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title={`Current theme: ${buttonText}. Left-click to change theme, right-click to change accent.`}
      >
        <PaintBrushIcon className={sketchy ? 'w-[18px] h-[18px]' : 'w-5 h-5'} />
        {showLabel && <span className="hidden sm:inline whitespace-nowrap">{buttonText}</span>}
        <ChevronDownIcon className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <input
        ref={colorInputRef}
        type="color"
        value={materialYouSourceColor || '#8B5CF6'}
        onChange={(event) => { setMaterialYouSourceColor(event.target.value); }}
        className="absolute w-0 h-0 opacity-0 -top-full -left-full"
        aria-label="Select Material You source color"
      />

      {isOpen && (
        <SketchyCard
          role="menu"
          aria-orientation="vertical"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-2 w-64 z-50 overflow-hidden animate-theme-fade-in-fast`}
          style={{ backgroundColor: 'var(--color-surface)' }}
          strokeColor={borderColor}
          surfaceColor={surfaceColor}
        >
          <ul className="py-1 max-h-80 overflow-y-auto">
            {availableThemes.map((theme) => {
              const isThemeActive = activeTheme.id === theme.id;

              return (
                <li key={theme.id}>
                  <button
                    type="button"
                    onClick={() => { handleThemeSelection(theme.id); }}
                    onContextMenu={handleRightClick}
                    className={`w-full text-left px-3 py-2 text-sm transition-colors rounded-md flex justify-between items-center ${
                      isThemeActive
                        ? 'bg-[var(--color-primary-container)] text-[var(--color-on-surface)] font-semibold'
                        : 'text-[var(--color-on-surface)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                    role="menuitem"
                  >
                    <span>{theme.name}</span>
                    <span className="flex items-center gap-2">
                      {isThemeActive && !theme.generative && (
                        <span className="text-xs text-[var(--color-on-surface-tertiary)] font-normal bg-black/20 px-1.5 py-0.5 rounded">
                          {activeAccent}
                        </span>
                      )}
                      {theme.generative && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={handlePaletteClick}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') handlePaletteClick(event as unknown as React.MouseEvent);
                          }}
                          className="p-1.5 hover:bg-black/20 rounded-md"
                          title="Choose source color"
                        >
                          <ColorPaletteIcon />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </SketchyCard>
      )}
    </div>
  );
}
