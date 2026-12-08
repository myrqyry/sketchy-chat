import React from 'react';

interface OverlaySurfaceProps {
  className?: string;
  children: React.ReactNode;
}

export const OverlaySurface: React.FC<OverlaySurfaceProps> = ({ className = '', children }) => {
  return (
    <div className={`rounded-xl border border-white/10 bg-black/70 backdrop-blur-sm ${className}`.trim()}>
      {children}
    </div>
  );
};

interface OverlayTextProps {
  className?: string;
  children: React.ReactNode;
}

export const OverlayText: React.FC<OverlayTextProps> = ({ className = '', children }) => {
  return <p className={`text-sm leading-relaxed ${className}`.trim()}>{children}</p>;
};
