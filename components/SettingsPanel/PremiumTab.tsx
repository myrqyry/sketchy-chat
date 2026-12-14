import React, { useState } from 'react';
import { STROKE_DASH_PATTERNS, type AppSettings, type PremiumStyle, type MessageRenderConfig } from '../../types';
import { PremiumControls } from './PremiumControls';
import { PremiumPreview } from './PremiumPreview';

interface Props {
  settings: AppSettings;
  setSettings: (next: AppSettings | ((prev: AppSettings) => AppSettings)) => void;
}

// Minimal renderConfig for preview — uses settings defaults
function buildPreviewConfig(settings: AppSettings): MessageRenderConfig {
  return {
    roughness: settings.roughness,
    bowing: settings.bowing,
    messageSeedOffset: settings.messageSeedOffset,
    fillStyle: settings.fillStyle,
    hachureAngle: settings.hachureAngle,
    hachureGap: settings.hachureGap,
    strokeWidth: settings.strokeWidth,
    fillWeight: settings.fillWeight,
    fillShapeRoughnessGain: settings.fillShapeRoughnessGain,
    disableMultiStroke: settings.disableMultiStroke,
    disableMultiStrokeFill: settings.disableMultiStrokeFill,
    preserveVertices: settings.preserveVertices,
    strokeLineDash: settings.strokeDashPreset === 'custom' ? settings.customStrokeDash : STROKE_DASH_PATTERNS[settings.strokeDashPreset],
    strokeLineDashOffset: settings.strokeLineDashOffset,
    animateScribble: settings.animateScribble,
    boilIntensity: settings.boilIntensity,
    animationSpeed: settings.animationSpeed,
    variationIntensity: settings.variationIntensity,
    themeColor: settings.themeColor,
    shadowEnabled: settings.shadowEnabled,
    shadowIntensity: settings.shadowIntensity,
    messageTailEnabled: settings.messageTailEnabled,
    messageShape: settings.messageShape,
    printMaterial: settings.printMaterial,
    printMaterialPalette: settings.printMaterialPalette,
    maxWidth: settings.customMessageWidth,
    doodleEnabled: false,
    doodleDensity: 3,
    alertDoodle: 'none',
    curveStepCount: settings.curveStepCount,
    curveFitting: settings.curveFitting,
    fillLineDash: settings.fillLineDash,
    fillLineDashOffset: settings.fillLineDashOffset,
    simplification: settings.simplification,
    dashOffset: settings.dashOffset,
    dashGap: settings.dashGap,
    zigzagOffset: settings.zigzagOffset,
    // Display
    emoteSizeMultiplier: settings.emoteSizeMultiplier,
    badgeSizeMultiplier: settings.badgeSizeMultiplier,
    textSizeMultiplier: settings.textSizeMultiplier,
    enableTextWrapping: settings.enableTextWrapping,
    maxMessageLines: settings.maxMessageLines,
    messageFont: settings.messageFont,
    // Rough.js - Stroke width overrides
    emoteStrokeWidth: settings.emoteStrokeWidth,
    badgeStrokeWidth: settings.badgeStrokeWidth,
    // Animations
    entryAnimation: settings.entryAnimation,
    exitAnimation: settings.exitAnimation,
    // Message styling
    userColorMessageBoxes: settings.userColorMessageBoxes,
    sevenTVPaintsEnabled: settings.sevenTVPaintsEnabled,
    sketchyEmotes: settings.sketchyEmotes,
    linkImageRoughSettings: settings.linkImageRoughSettings,
    optimizeLongEmotes: settings.optimizeLongEmotes,
    emoteFrameThreshold: settings.emoteFrameThreshold,
    emoteRoughness: settings.emoteRoughness,
    emoteFillWeight: settings.emoteFillWeight,
    badgeFillWeight: settings.badgeFillWeight,
    imageVectorStyle: settings.imageVectorStyle,
    imageRoughOptions: settings.imageRoughOptions,
    badgeRoughness: settings.badgeRoughness,
    badgeRoughOptions: settings.badgeRoughOptions,
    sketchyBadges: settings.sketchyBadges,
    // Smart Annotations
    autoHighlightKeywords: settings.autoHighlightKeywords,
    autoHighlightUsers: settings.autoHighlightUsers,
    autoHighlightNumbers: settings.autoHighlightNumbers,
    autoHighlightEmotes: settings.autoHighlightEmotes,
    annotationStyle: settings.annotationStyle,
    // Animation Fine-tuning
    boilFrequency: settings.boilFrequency,
    annotationStagger: settings.annotationStagger,
    forceHighDensity: settings.forceHighDensity,
  };
}

export const PremiumTab: React.FC<Props> = ({ settings, setSettings }) => {
  const [draft, setDraft] = useState<PremiumStyle>(() => settings.premiumStyle ?? {});
  const previewConfig = buildPreviewConfig(settings);

  const handleChange = (next: PremiumStyle) => {
    setDraft(next);
    setSettings((prev) => ({ ...prev, premiumStyle: next }));
  };

  return (
    <div className="space-y-4">
      <PremiumPreview premiumStyle={draft} renderConfig={previewConfig} />
      <PremiumControls value={draft} onChange={handleChange} />
    </div>
  );
};
