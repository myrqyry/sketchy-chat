import React from 'react';
import { AppSettings } from '../../types';
import { SketchyCard } from '../SketchyCard';
import { ThemeColors } from './SettingsThemeContext';

export interface TabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  themeColors: ThemeColors;
}

interface PanelSectionProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export const PanelSection: React.FC<PanelSectionProps> = ({
  title,
  description,
  action,
  className = '',
  children,
}) => {
  return (
    <section className={`space-y-3 ${className}`.trim()}>
      <div className="sketch-panel-section-rule flex flex-wrap items-end justify-between gap-3 pb-2">
        <div className="space-y-1">
          <p className="sketch-panel-heading text-lg font-bold tracking-wide">
            {title}
          </p>
          {description && <p className="sketch-help-text text-sm leading-snug">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
};

interface PanelCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  children: React.ReactNode;
  as?: 'div' | 'section';
}

export const PanelCard: React.FC<PanelCardProps> = ({ className = '', children, as = 'div', ...rest }) => {
  // Preserve the previous default breathing room unless the caller sets its own
  // padding utility. Both classes would otherwise fight in the generated CSS.
  const padding = /\bp-\d/.test(className) ? '' : 'p-4';
  return (
    <SketchyCard as={as} className={`${padding} ${className}`.trim()} {...rest}>
      {children}
    </SketchyCard>
  );
};

interface PanelTextProps {
  className?: string;
  children: React.ReactNode;
}

export const PanelText: React.FC<PanelTextProps> = ({ className = '', children }) => {
  return <p className={`sketch-help-text text-sm leading-snug ${className}`.trim()}>{children}</p>;
};
