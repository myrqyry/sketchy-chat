import React, { useRef, memo } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { SystemEvent, AppSettings, STROKE_DASH_PATTERNS } from '../types';
import ScribbleBox from './ScribbleBox';
import { EventArtwork, hasEventArtwork } from './EventArtwork';

const ALERT_DISPLAY_DURATION_MS = 6000;
const ALERT_ROUGHNESS_OFFSET = 1;
const ALERT_BOWING_OFFSET = 0.5;
const ALERT_STROKE_WIDTH_OFFSET = 1;
const ALERT_DOODLE_DENSITY = 3;
const ALERT_BOIL_INTENSITY_OFFSET = 2;
const ALERT_HACHURE_GAP = 6;

const ALERT_COLORS: Record<string, string> = {
  sub: '#FFEF00',
  resub: '#FFD700',
  subgift: '#FFA500',
  submysterygift: '#FF8C00',
  raid: '#E0B0FF',
  bits: '#B0E0E6',
  hosted: '#DDA0DD',
  redeem: '#98FB98',
  default: '#98FB98'
};

const ALERT_LABELS: Record<string, string> = {
  sub: 'NEW SUB!',
  resub: 'RESUB!',
  subgift: 'GIFT SUB!',
  submysterygift: 'COMMUNITY GIFT!',
  raid: 'RAID!',
  bits: 'BITS!',
  hosted: 'HOST!',
  redeem: 'REDEEM!',
};

interface AlertDisplayProps {
  alert: SystemEvent | null;
  settings: AppSettings;
}

export const AlertDisplay: React.FC<AlertDisplayProps> = memo(({ alert, settings }) => {
  const alertRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (alert && !hasEventArtwork(alert.type) && alertRef.current) {
      if (gsap.effects.sketchyAlert) {
         gsap.effects.sketchyAlert(alertRef.current, { type: alert.type });
      }
    }
  }, [alert]);

  if (!alert) return null;
  if (hasEventArtwork(alert.type)) {
    return <div className="event-alert-anchor"><EventArtwork key={alert.id} event={alert} settings={settings}/></div>;
  }

  return (
    <div ref={alertRef} className="fixed top-12 left-1/2 -translate-x-1/2 z-45">
      <ScribbleBox
        roughness={settings.roughness + ALERT_ROUGHNESS_OFFSET}
        bowing={settings.bowing + ALERT_BOWING_OFFSET}
        strokeWidth={settings.strokeWidth + ALERT_STROKE_WIDTH_OFFSET}
        fillStyle="hachure"
        fillWeight={settings.fillWeight}
        fillShapeRoughnessGain={settings.fillShapeRoughnessGain}
        hachureGap={ALERT_HACHURE_GAP}
        strokeLineDash={settings.strokeDashPreset === 'custom' ? settings.customStrokeDash : STROKE_DASH_PATTERNS[settings.strokeDashPreset]}
        strokeLineDashOffset={settings.strokeLineDashOffset}
        disableMultiStrokeFill={settings.disableMultiStrokeFill}
        preserveVertices={settings.preserveVertices}
        backgroundColor={ALERT_COLORS[alert.type] || ALERT_COLORS.default}
        strokeColor="#000"
        doodles={true}
        doodleStyle={settings.alertDoodle}
        doodleDensity={ALERT_DOODLE_DENSITY}
        animated={settings.animateScribble}
        boilIntensity={settings.boilIntensity + ALERT_BOIL_INTENSITY_OFFSET}
        animationSpeed={settings.animationSpeed}
        messageShape="ellipse"
      >
        <div className="text-center text-black">
          <div className="text-4xl font-black">{ALERT_LABELS[alert.type] || `${alert.type}!`}</div>
          <div className="text-2xl mt-1 font-black underline decoration-wavy">{alert.user}</div>
          <div className="text-lg font-bold italic opacity-80">{alert.message}</div>
        </div>
      </ScribbleBox>
    </div>
  );
});
