import {resolvePaintPaper} from '../utils/paintPaper';
import {readableInk,messageLineHeight} from '../utils/readability';
import { resolveMessageArtworkPadding } from '../utils/messageSpacing';
/**
 * ChatMessageItem - Enhanced Chat Message Component
 * 
 * Features:
 * - Full GSAP animation integration with multiple presets
 * - Rough-notation for dynamic annotations
 * - Support for multiple chat modes (vertical, horizontal, danmaku, bubble, comic)
 * - Configurable entry/exit animations
 * - Boil/jitter effect for hand-drawn feel
 */

import React, { useRef, useMemo, useEffect, useState, memo } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { annotate, annotationGroup } from 'rough-notation';
import type { RoughAnnotationType, RoughAnnotationConfig, BracketType } from 'rough-notation/lib/model';
import { 
  BadgeMap, 
  ChatMessage, 
  TriggerRule, 
  ChatMode,
  ParsedMessageNode,
  MessageRenderConfig,
  SketchyImageResult,
  type FillStyle,
  type PremiumStyle,
} from '../types';
import ScribbleBox from './ScribbleBox';
import SketchyUnderline from './SketchyUnderline';
import SketchyEmote from './SketchyEmote';
import { EmoteOverlayStack } from './EmoteOverlayStack';
import { FfzEmoteEffects } from './FfzEmoteEffects';
import { BttvEmoteEffects } from './BttvEmoteEffects';
import { FFZ_EFFECT_FLAGS } from '../utils/ffzModifiers';
import { badgeImageUrl, nativeRoleFallbacks } from '../utils/viewerBadges';
import { PaintedUsername } from './PaintedUsername';
import { getThemeColors } from '../utils/colors';
import { resolveMaterialColors } from '../utils/printMaterials';
import { useSketchyImages } from '../hooks/useSketchyImages';
import { fitSketchyDimensions } from '../utils/sketchyImage';
import { seededRandom } from '../utils/seededRandom';
import { startDanmaku } from '../utils/danmakuLayout';
import { resolveBadgeInk } from '../utils/imageInkLink';
import { animateDeletion } from '../utils/deletionAnimation';
import { CHAT_FONTS, normalizeChatFont } from '../constants/chatFonts';

const EMPTY_RULES: TriggerRule[] = [];
const ANIMATION_DURATION = 0.35;

interface Props {
  message: ChatMessage;
  badgesMap: BadgeMap;
  renderConfig: MessageRenderConfig;

  onExpire?: (id: string) => void;
  /** Capacity evictions use the selected exit instead of instantly unmounting. */
  retiring?: boolean;
  hideAfter?: number;
  triggerRules?: TriggerRule[];
  chatMode?: ChatMode;
  preview?: boolean;
}

const toRoughAnnotationType = (effect: string): RoughAnnotationType | null => {
  switch (effect) {
    case 'underline':
    case 'box':
    case 'circle':
    case 'highlight':
    case 'strike-through':
    case 'crossed-off':
    case 'bracket':
      return effect;
    default:
      return null;
  }
};

interface MessageContentProps {
  nodes: ParsedMessageNode[];
  emoteSources: Record<string, SketchyImageResult>;
  emoteLoading: Set<string>;
  sketchyEmotes?: boolean;
  emoteSizeMultiplier?: number;
  emoteSizeFit?: 'height' | 'contain';
  emoteInkRoughness?: number;
  emoteInkStrokeWidth?: number;
  allowOverflow?: boolean;
  strokeColor?: string;
  backgroundColor?: string;
  animationSpeed?: number;
  animateScribble?: boolean;
  shadowEnabled?: boolean;
}

const getNodeKey = (node: ParsedMessageNode, index: number): string => {
  switch (node.type) {
    case 'emote': return `node-${node.type}-${String(index)}-${node.src.slice(0, 20)}`;
    case 'link': return `node-${node.type}-${String(index)}-${node.href.slice(0, 20)}`;
    case 'text': return `node-${node.type}-${String(index)}-${node.content.slice(0, 10)}`;
    case 'custom-underline': return `node-${node.type}-${String(index)}-${node.content.slice(0, 10)}`;
    case 'space': return `node-${node.type}-${String(index)}`;
  }
};

export const MessageContent: React.FC<MessageContentProps> = memo(({
  nodes,
  emoteSources,
  emoteLoading,
  sketchyEmotes = false,
  emoteSizeMultiplier = 1,
  emoteSizeFit = 'height',
  emoteInkRoughness = 1.4,
  emoteInkStrokeWidth = 1.2,
  allowOverflow = true,
  strokeColor = '#111',
  backgroundColor,
  animationSpeed = 1,
  animateScribble = false,
  shadowEnabled = false,
}) => {
  const emoteSize = Math.round(32 * emoteSizeMultiplier);

  return (
    <>
      {nodes.map((node, i) => {
        const stableKey = getNodeKey(node, i);
        switch (node.type) {
          case 'space':
            // A non-breaking separator can occupy its own empty line after a
            // long link. Normal spaces collapse at line edges and wrap cleanly.
            return ' ';
          case 'text':
            return (
              <span
                key={stableKey}
                data-annotate={node.annotation}
                className="inline-block origin-center px-1"
              >
                {node.content}
              </span>
            );
          case 'link':
            return (
              <span key={stableKey} className="inline-flex items-center gap-0.5">
                <a
                  href={node.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-annotate={node.annotation}
                  className="inline-block origin-center underline underline-offset-2"
                  style={node.color ? { color: node.color } : undefined}
                >
                  {node.content}
                </a>
                {node.showArrow && (
                  <span className="text-[8px] opacity-60" aria-hidden="true">
                    ↗
                  </span>
                )}
              </span>
            );
          case 'emote': {
            // Native text when sketching is off or the local SVG was unavailable
            // (e.g. offline before that particular icon has been cached).
            if (node.isUnicodeEmoji && (!sketchyEmotes ||
              (emoteSources[node.src]?.liveSketch && emoteSources[node.src]?.dataUrl === node.src))) {
              return <span key={stableKey} className="inline-block align-middle">{node.alt}</span>;
            }
            const result = node.isLocalSticker ? undefined : emoteSources[node.src];
            // Pending conversion gets a scribble until the artwork request settles.
            const src = result?.dataUrl ?? node.src;
            const width = result?.width;
            const height = result?.height;
            const fitSourceDimensions = result?.liveSketch === true && (width == null || height == null);
            const renderedWidth = width ?? emoteSize;
            const renderedHeight = height ?? emoteSize;
            // FFZ and BTTV share the same basic flip/stretch transform semantics.
            const visualEffects = (node.ffzEffects ?? 0) | (node.bttvEffects ?? 0);
            const hasGrowX = (visualEffects & FFZ_EFFECT_FLAGS.growX) !== 0;
            const bttvWide = ((node.bttvEffects ?? 0) & FFZ_EFFECT_FLAGS.growX) !== 0;
            const displayWidth = renderedWidth * (bttvWide ? 4 : hasGrowX ? 2 : 1);
            const hasOverlays = (node.overlays?.length ?? 0) > 0;
            const withOverlays = (base: React.ReactNode) => hasOverlays && !fitSourceDimensions
              ? (
                <React.Fragment key={stableKey}>
                  <EmoteOverlayStack
                    layers={node.overlays ?? []}
                    sources={emoteSources}
                    loading={emoteLoading}
                    noGapBefore={node.noGapBefore}
                    noGapAfter={node.noGapAfter}
                  >
                    {base}
                  </EmoteOverlayStack>
                </React.Fragment>
              )
              : base;
            const withEffects = (base: React.ReactNode) => !fitSourceDimensions && (visualEffects || node.bttvEffects)
              ? (
                <span key={stableKey} className="relative inline-block align-middle"
                  style={{ width: displayWidth, height: renderedHeight }}>
                  <FfzEmoteEffects flags={visualEffects}><BttvEmoteEffects flags={node.bttvEffects ?? 0}>{base}</BttvEmoteEffects></FfzEmoteEffects>
                </span>
              )
              : base;

            const imgStyle: React.CSSProperties = {
              height: height != null ? `${String(height)}px` : `${String(emoteSize)}px`,
              maxHeight: allowOverflow ? 'none' : height != null ? `${String(height)}px` : `${String(emoteSize)}px`,
              zIndex: allowOverflow ? 5 : undefined,
              ...(hasOverlays || visualEffects ? { margin: 0 } : {}),
              ...(hasGrowX ? { width: displayWidth, objectFit: 'fill' as const } : {}),
              ...(node.noGapBefore ? { marginLeft: 0 } : {}),
              ...(node.noGapAfter ? { marginRight: 0 } : {}),
            };

            if (sketchyEmotes && !result && emoteLoading.has(node.src) && !node.isLocalSticker) {
              // Pending must render on the first pass, including the 350ms
              // conversion debounce, without a presentation timeout.
              const pending = (
                <SketchyEmote
                  key={stableKey}
                  src={node.src}
                  alt={node.alt}
                  width={renderedWidth}
                  height={renderedHeight}
                  strokeColor={strokeColor}
                  loading
                  animated={false}
                  annotation={node.annotation}
                  className={allowOverflow ? 'overflow-visible' : ''}
                  style={imgStyle}
                  overlayLayers={node.overlays}
                  overlaySources={emoteSources}
                  overlayLoading={emoteLoading}
                  ffzEffects={visualEffects}
                  bttvEffects={node.bttvEffects}
                  wideScale={bttvWide ? 4 : undefined}
                />
              );
              return node.annotation === 'custom-underline'
                ? (
                  <span key={stableKey} className="relative inline-block align-middle">
                    {pending}
                    <SketchyUnderline color="currentColor" strokeWidth={3} duration={0.5} />
                  </span>
                )
                : pending;
            }

            if (node.annotation === 'custom-underline') {
              return withEffects(withOverlays(
                <span
                  key={stableKey}
                  className={`relative inline-block mx-1 align-middle ${allowOverflow ? 'overflow-visible' : ''}`}
                  style={{
                    ...imgStyle,
                    width: result && width ? `${String(width)}px` : undefined,
                    ...(fitSourceDimensions ? {height: undefined, maxHeight: undefined} : {}),
                  }}
                >
                  {src && (sketchyEmotes && result ? (
                    <SketchyEmote
                      src={src}
                      alt={node.alt}
                      width={renderedWidth}
                      height={renderedHeight}
                      animated={false}
                      strokeColor={strokeColor}
                      backgroundColor={backgroundColor}
                      style={imgStyle}
                      animateScribble={animateScribble}
                      boilFrames={result.frames}
                      atlas={result.atlas}
                      frameDurations={result.frameDurations}
                      liveSketch={result.liveSketch}
                      roughness={emoteInkRoughness}
                      strokeWidth={emoteInkStrokeWidth}
                      fitSourceDimensions={fitSourceDimensions}
                      sizeFit={emoteSizeFit}
                      overlayLayers={fitSourceDimensions ? node.overlays : undefined}
                      overlaySources={emoteSources}
                      overlayLoading={emoteLoading}
                      ffzEffects={fitSourceDimensions ? visualEffects : 0}
                      bttvEffects={fitSourceDimensions ? node.bttvEffects : 0}
                      wideScale={bttvWide ? 4 : undefined}
                      sketchFrame={false}
                      boilFrameDuration={0.15 / Math.max(0.5, animationSpeed)}
                    />
                  ) : (
                    <img
                      src={src}
                      alt={node.alt}
                      width={renderedWidth}
                      height={renderedHeight}
                      className="w-auto object-contain"
                      style={imgStyle}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ))}
                  <SketchyUnderline color="currentColor" strokeWidth={3} duration={0.5} />
                </span>
              ));
            }

            if (!src) return null;

            if (result) {
              // Keep layers inside SketchyEmote so GSAP reveal/boil animates
              // the complete composed image, not just the base.
              return (
                <SketchyEmote
                  key={stableKey}
                  src={src}
                  alt={node.alt}
                  width={renderedWidth}
                  height={renderedHeight}
                  strokeColor={strokeColor}
                  backgroundColor={backgroundColor}
                  duration={ANIMATION_DURATION / animationSpeed}
                  zIndex={allowOverflow ? 5 : undefined}
                  style={imgStyle}
                  annotation={node.annotation}
                  className={allowOverflow ? 'overflow-visible' : ''}
                  animateScribble={animateScribble}
                  boilFrames={result.frames}
                  atlas={result.atlas}
                  frameDurations={result.frameDurations}
                  liveSketch={result.liveSketch}
                  roughness={emoteInkRoughness}
                  strokeWidth={emoteInkStrokeWidth}
                  fitSourceDimensions={fitSourceDimensions}
                  sizeFit={emoteSizeFit}
                  sketchFrame={false}
                  boilFrameDuration={0.15 / Math.max(0.5, animationSpeed)}
                  shadowEnabled={shadowEnabled}
                  overlayLayers={node.overlays}
                  overlaySources={emoteSources}
                  overlayLoading={emoteLoading}
                  ffzEffects={visualEffects}
                  wideScale={bttvWide ? 4 : undefined}
                  bttvEffects={node.bttvEffects}
                />
              );
            }

            return withEffects(withOverlays(
              <img
                key={stableKey}
                src={src}
                alt={node.alt}
                width={renderedWidth}
                height={renderedHeight}
                data-annotate={node.annotation}
                className={`inline-block w-auto mx-1 align-middle object-contain ${allowOverflow ? 'overflow-visible' : ''}`}
                style={imgStyle}
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            ));
          }
          case 'custom-underline':
            return (
              <span key={stableKey} className="relative inline-block px-1">
                 {node.content}
                 <SketchyUnderline color={node.color} strokeWidth={3} duration={0.5} />
              </span>
            );
          default:
            return null;
        }
      })}
    </>
  );
});
MessageContent.displayName = 'MessageContent';

const ChatMessageItem: React.FC<Props> = ({ 
  message, 
  badgesMap, 
  renderConfig,
  onExpire,
  retiring = false,
  hideAfter, 
  triggerRules, 
  chatMode,
  preview = false,
}) => {
   const {
    roughness,
    bowing,
    messageSeedOffset,
    animateScribble,
    themeColor,
    entryAnimation,
    exitAnimation,
    boilIntensity,
    animationSpeed,
    variationIntensity,
    fillStyle,
    hachureAngle,
    hachureGap,
    strokeWidth,
    disableMultiStroke,
    disableMultiStrokeFill,
    preserveVertices,
    fillWeight,
    fillShapeRoughnessGain,
    emoteStrokeWidth,
    badgeStrokeWidth,
    strokeLineDash,
    strokeLineDashOffset,
    // Curve settings
    curveStepCount,
    curveFitting,
    // Fill dash & simplification
    fillLineDash,
    fillLineDashOffset,
    simplification,
    // Fill style specific
    dashOffset,
    dashGap,
    zigzagOffset,
    shadowEnabled,
    shadowIntensity,
    messageTailEnabled,
    messageShape,
    printMaterial,
    printMaterialPalette,
    sketchyEmotes,
    sketchyBadges,
    optimizeLongEmotes,
    emoteFrameThreshold,
    emoteRoughness,
    emoteFillWeight,
    badgeFillWeight,
    imageVectorStyle,
    imageRoughOptions,
    badgeRoughness,
    badgeRoughOptions,
    linkImageRoughSettings,
    userColorMessageBoxes,
    sevenTVPaintsEnabled,
    doodleEnabled,
    doodleDensity,
    alertDoodle,
    maxWidth,
    emoteSizeMultiplier,
    badgeSizeMultiplier,
    textSizeMultiplier,
    enableTextWrapping,
    maxMessageLines,
    messageFont,
    annotationStyle,
    boilFrequency,
    annotationStagger,
    forceHighDensity,
    messageSpacing,
    premiumStyle: globalPremiumStyle,
  } = renderConfig;
  const triggerRulesVal = triggerRules ?? EMPTY_RULES;
  const triggerRulesKey = useMemo(
    () => JSON.stringify(triggerRulesVal),
    [triggerRulesVal]
  );

  // Premium style — global config only (no per-user override)
  const premiumStyle = globalPremiumStyle;

  const containerRef = useRef<HTMLDivElement>(null);
  const motionRef = useRef<HTMLDivElement>(null);
  const [flightEntered,setFlightEntered]=useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const usernameRef = useRef<HTMLSpanElement>(null);
  const onExpireRef = useRef(onExpire);
  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);

  const resolvedMessageFont = useMemo(() => {
    if (messageFont === 'random') {
      const idx = Math.floor(seededRandom(message.id + 'font') * CHAT_FONTS.length);
      return CHAT_FONTS[idx].id;
    }
    return normalizeChatFont(messageFont);
  }, [messageFont, message.id]);

  const resolvedFillStyle = useMemo(() => {
    if (fillStyle === 'random') {
      const styles: Exclude<FillStyle, 'random'>[] = ['hachure', 'solid', 'zigzag', 'cross-hatch', 'dots', 'dashed', 'zigzag-line'];
      const idx = Math.floor(seededRandom(message.id + 'fill') * styles.length);
      return styles[idx];
    }
    return fillStyle;
  }, [fillStyle, message.id]);

  // Theme-based colors
  const { backgroundColor, strokeColor, textColor, accentColor } = useMemo(() => {
    return resolveMaterialColors(getThemeColors(themeColor, {
      useUserColorBoxes: userColorMessageBoxes,
      userAccentColor: message.color,
      username: message.username,
    }), printMaterial, printMaterialPalette, userColorMessageBoxes || (sevenTVPaintsEnabled && Boolean(message.sevenTVPaint?.layers.length)));
  }, [message.color, message.username, themeColor, userColorMessageBoxes, printMaterial, printMaterialPalette, sevenTVPaintsEnabled, message.sevenTVPaint]);

  const emoteUrls = useMemo(() =>
    Array.from(new Set(
      message.parsedContent
        ?.filter((n): n is Extract<ParsedMessageNode, {type:'emote'}> => n.type === 'emote')
        .flatMap(n => [...(n.isLocalSticker ? [] : [n.src]), ...(n.overlays?.map(layer => layer.src) ?? [])]) ?? []
    )), [message.parsedContent]);

  const emoteImageOptions = useMemo(() => ({
    optimizeLongEmotes,
    emoteFrameThreshold,
    vectorStyle: imageVectorStyle,
    roughOptions: imageRoughOptions,
    roughness: emoteRoughness ?? 2.7,
    fillWeight: emoteFillWeight ?? fillWeight,
    bowing: bowing ?? 1,
    size: Math.round(36 * emoteSizeMultiplier),
    sizeFit: 'height' as const,
    stroke: strokeColor,
    background: backgroundColor,
    strokeWidth: emoteStrokeWidth,
    boilFrames: animateScribble ? Math.max(2, Math.min(4, Math.round(boilIntensity))) : 1,
    boilStrength: Math.max(0.5, Math.min(2.5, boilIntensity / 3)),
  }), [optimizeLongEmotes, emoteFrameThreshold, imageVectorStyle, imageRoughOptions, emoteRoughness, emoteFillWeight, fillWeight, bowing, strokeColor, backgroundColor, emoteStrokeWidth, emoteSizeMultiplier, animateScribble, boilIntensity]);

  const { sources: sketchyEmoteSources, loading: emoteLoading } = useSketchyImages(
    emoteUrls, sketchyEmotes, emoteImageOptions
  );

  const badgeUrls = useMemo(() => {
    const badges = message.badges ?? {};
    const entries = Object.keys(badges) as (keyof typeof badges)[];
    const nativeUrls = entries.flatMap(key => {
      const ver = badges[key];
      const url = badgesMap[key]?.[ver];
      return url ? [url] : [];
    });
    const cosmeticUrls = (message.cosmeticBadges ?? [])
      .flatMap(badge => {
        const url = badgeImageUrl(badge);
        return url ? [url] : [];
      });
    return [...nativeUrls, ...cosmeticUrls];
  }, [message.badges, message.cosmeticBadges, badgesMap]);

  const badgeInk = resolveBadgeInk({ linkImageRoughSettings, emoteRoughness,
    emoteFillWeight, imageRoughOptions, badgeRoughness, badgeFillWeight, badgeRoughOptions });
  const badgeImageOptions = useMemo(() => ({
    optimizeLongEmotes: false,
    vectorStyle: imageVectorStyle,
    roughOptions: badgeInk.roughOptions,
    roughness: badgeInk.roughness,
    outlineRegions: false, // Never sketch an enclosing silhouette around badges
    fillWeight: badgeInk.fillWeight ?? fillWeight,
    size: Math.round(28 * badgeSizeMultiplier),
    stroke: strokeColor,
    background: backgroundColor,
    strokeWidth: badgeStrokeWidth,
  }), [imageVectorStyle, badgeInk.roughOptions, badgeInk.roughness, badgeInk.fillWeight, fillWeight, strokeColor, backgroundColor, badgeStrokeWidth, badgeSizeMultiplier]);

  const { sources: sketchyBadgeSources } = useSketchyImages(
    badgeUrls, sketchyBadges, badgeImageOptions
  );

  // Chat mode layout styles
  const modeStyles = useMemo(() => {
    switch (chatMode) {
      case 'danmaku':
        return {
          container: preview ? {} : {
            position: 'absolute' as const,
            top: 0,
            left: 0,
            width: 'max-content',
            maxWidth: '100%',
            maxHeight: 'calc(100% - 8px)',
            translate: 'var(--danmaku-x, 100cqw) var(--danmaku-y, 0px)',
            visibility: 'var(--danmaku-visibility, hidden)' as React.CSSProperties['visibility'],
            zIndex: 10,
          },
          wrapper: preview ? 'danmaku-preview' : 'danmaku-message'
        };

      case 'bubble':
        return {
          container: {paddingLeft:24},
          wrapper: 'bubble-message'
        };
      
      case 'comic': {
        return {
          container: {
            paddingBottom: 28,
          },
          wrapper: 'comic-message'
        };
      }
      
      case 'horizontal':
        return {
          container: {},
          wrapper: 'horizontal-message shrink-0'
        };
      
      case 'flow':
        {
          const flowMaxWidth = maxWidth && Number.isFinite(maxWidth) && maxWidth > 0
            ? `${String(maxWidth)}px`
            : undefined;

        return {
          container: {
            display: 'inline-block',
            verticalAlign: 'top',
            maxWidth: flowMaxWidth === undefined ? '100%' : `min(100%, ${flowMaxWidth})`,
          },
          wrapper: 'flow-message'
        };
        }
      
      default: // vertical
        return {
          container: {},
          wrapper: 'vertical-message'
        };
    }
  }, [chatMode, message.id, maxWidth, preview]);

  // Main animation effect using useGSAP for automatic cleanup and context
  useGSAP(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const artwork = motionRef.current ?? container;
    const context = gsap.context(()=>{ /* Deferred flight effects belong to this lifecycle. */ });
    let stopFlight: (()=>void)|undefined;
    let entryTween: gsap.core.Tween | gsap.core.Timeline | null = null;
    let exitDelay: gsap.core.Tween | null = null;

    let exitTimeline: gsap.core.Timeline | gsap.core.Tween | null = null;
    let exitTimeout: number | null = null;
    let exitStarted = false;
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const expireOnce = () => { if (!expired) { expired = true; onExpireRef.current?.(message.id); } };
    let expired = false;
    const startExit = () => {
      if (exitStarted) return;
      exitStarted = true;
      entryTween?.kill();
      // Unlike slowing the global GSAP clock, this also ensures the owning
      // React state is retired promptly when reduced motion is requested.
      if (reducedMotion) {
        expireOnce();
      } else if (gsap.effects.sketchyExit) {
        exitTimeline = gsap.effects.sketchyExit(artwork, {
          preset: exitAnimation,
          speed: animationSpeed,
          themeColor,
          messageId: message.id,
          onComplete: expireOnce
        });
      } else {
        if (import.meta.env.DEV) {
          console.warn('[ChatMessageItem] sketchyExit GSAP effect not registered');
        }
        expireOnce();
      }
    };

    const startEntry = () => {
      if (exitStarted) return;
      if(chatMode==='danmaku'&&!preview)setFlightEntered(true);
      if (gsap.effects.sketchyEntry) {
        entryTween=gsap.effects.sketchyEntry(artwork,{
          preset:entryAnimation,speed:animationSpeed,themeColor,messageId:message.id,
        });
      }
      if (hideAfter != null && hideAfter > 0 && !preview) {
        if (reducedMotion) exitTimeout=window.setTimeout(startExit,hideAfter);
        else exitDelay=gsap.delayedCall(hideAfter/1000,startExit);
      }
    };
    // 1. Entry and exit are mutually exclusive for a retained message.
    if (preview && chatMode === 'danmaku') {
      startEntry();
    } else if (chatMode === 'danmaku' && (retiring || message.deletionStyle) && container.dataset.danmakuState === 'waiting') {
      expireOnce();
    } else if (message.deletionStyle) {
      // Mask is visible in the same frame as moderation. Only the short
      // transform remains before the visual is finally unmounted.
      if (reducedMotion) expireOnce();
      else exitTimeline = animateDeletion(
        artwork, message.deletionStyle, animationSpeed,
        expireOnce,
      );
    } else if (retiring) {
      startExit();
    } else if (chatMode === 'danmaku') {
      setFlightEntered(false);
      stopFlight=startDanmaku(container,animationSpeed,expireOnce,{
        onEnter:()=>context.add(startEntry),
        onExit:()=>{if(exitAnimation!=='none')context.add(startExit);},
      });
    } else {
      startEntry();
    }

    return () => {
      stopFlight?.();
      context.revert();
      entryTween?.kill();
      exitDelay?.kill();
      exitTimeline?.kill();
      if (exitTimeout !== null) window.clearTimeout(exitTimeout);
    };
  }, {
    // Message entry/exit is a lifecycle, not an editor preview animation.
    dependencies: [message.id, message.deletionStyle, retiring, chatMode, preview],
    scope: containerRef,
    revertOnUpdate: true,
  });

  // Annotations and continuous handwritten boil have their own context.
  // Changing trigger rules can refresh annotations without resetting the
  // message's entry animation, exit timer, or danmaku travel position.
  useGSAP(() => {
    if (!containerRef.current) return;
    if(chatMode==='danmaku'&&!preview&&!flightEntered)return;
    // 2. Rough Notation annotations
    const annotations: ReturnType<typeof annotate>[] = [];
    
    // Find applicable trigger rules
    const applicableRules = triggerRulesVal.filter(r => {
      switch (r.type) {
        case 'user':    return r.pattern.toLowerCase() === message.username.toLowerCase();
        case 'role':
          if (r.pattern === 'mod') return !!message.isMod;
          if (r.pattern === 'sub') return !!message.isSub;
          return false;
        case 'keyword': return message.content?.toLowerCase().includes(r.pattern.toLowerCase());
        case 'emote':   return message.parsedContent?.some(n => n.type === 'emote' && n.alt === r.pattern);
        case 'bits':    return false;
      }
    });

     // Annotate username
     if (usernameRef.current) {
       const effect = applicableRules.find(r => ['underline', 'circle', 'box'].includes(r.effect))?.effect || 'underline';
       if (message.isMod || applicableRules.some(r => ['underline', 'circle', 'box'].includes(r.effect))) {
         const rule = applicableRules.find(r => ['underline', 'circle', 'box'].includes(r.effect));
         
          // Enhanced annotation with more Rough Notation features
          const isBracket = effect === 'box' && rule?.brackets;
          const annotationConfig: RoughAnnotationConfig = {
            type: isBracket ? 'bracket' : (effect as RoughAnnotationType),
            color: strokeColor,
            strokeWidth: 2,
            padding: effect === 'circle' ? 8 : 3,
            iterations: effect === 'circle' ? 2 : 1,
            animationDuration: 400 / animationSpeed,
            // Add RTL support if needed
            rtl: message.username.match(/[\u0600-\u06FF\u0590-\u05FF]/) ? true : false,
            // Add bracket support for special cases
            ...(isBracket ? { brackets: rule.brackets } : {})
          };
         
         annotations.push(annotate(usernameRef.current, annotationConfig));
       }
     }

    // Annotate content based on rules
    const contentEffects = applicableRules.filter(r => ['highlight', 'bracket', 'strike-through', 'crossed-off'].includes(r.effect));
    if (contentRef.current && contentEffects.length > 0) {
      const rule = contentEffects[0];
      const effect = toRoughAnnotationType(rule.effect);
      const intensity = rule.intensity || 5;

      if (effect) {
        const getAnnotationColor = () => {
          if (rule.color) return rule.color;
          switch (effect) {
            case 'highlight': return `rgba(255, 255, 0, ${String(0.2 + intensity * 0.05)})`;
            case 'strike-through': case 'crossed-off': return '#ff4444';
            default: return strokeColor;
          }
        };

        annotations.push(annotate(contentRef.current, {
          type: effect,
          color: getAnnotationColor(),
          strokeWidth: 2 + (intensity / 5),
          padding: effect === 'highlight' ? [2, 6] : 8,
          animationDuration: 500 / animationSpeed,
          multiline: rule.multiline !== false,
          iterations: effect === 'crossed-off' ? 2 : 1,
          rtl: rule.rtl || false,
          brackets: rule.brackets
        }));
      }
    }

    // Check for data-annotate attributes in content
    const annotatedElements = contentRef.current?.querySelectorAll('[data-annotate]');
    annotatedElements?.forEach((el) => {
      const rawType = el.getAttribute('data-annotate');
      const type = rawType ? toRoughAnnotationType(rawType) : null;
      if (type) {
        annotations.push(annotate(el as HTMLElement, {
          type,
          color: type === 'highlight' ? 'rgba(255, 230, 0, 0.4)' : (type === 'strike-through' ? '#ff4444' : strokeColor),
          strokeWidth: type === 'highlight' ? 10 : 2,
          padding: type === 'highlight' ? [0, 5] : 5,
          iterations: type === 'circle' ? 2 : 1,
          multiline: true,
          animationDuration: 400 / animationSpeed,
        }));
      }
    });

    // Show annotations with stagger
    let group: ReturnType<typeof annotationGroup> | null = null;
    let annotationDelay: gsap.core.Tween | null = null;
    let isGroupShown = false;
    if (annotations.length > 0) {
      group = annotationGroup(annotations);
      const staggerDelay = annotationStagger ?? 0;
      annotationDelay = gsap.delayedCall((0.6 + staggerDelay / 1000) / animationSpeed, () => {
        group?.show();
        isGroupShown = true;
      });
    }

    // Boil belongs to ScribbleBox's hand-drawn ink paths, not the HTML text.
    // Transforming individual message children shakes their glyphs and emotes.

    return () => {
      annotationDelay?.kill();
      if (isGroupShown) group?.hide();
      annotations.forEach(a => {
        try { a.remove(); } catch (_) {}
      });
    };
  }, {
    dependencies: [
      message.id, message.username, message.isMod, message.isSub, message.isEmoteOnly,
      triggerRulesKey, strokeColor, annotationStagger, animationSpeed, chatMode, preview, flightEntered,
    ],
    scope: containerRef,
    revertOnUpdate: true,
  });

  // Build badge elements
  const badgeSize = Math.round(18 * badgeSizeMultiplier);
  const userBadges = useMemo(() => {
    const badges: React.ReactNode[] = [];
    const badgeEntries = message.badges ? Object.entries(message.badges) : [];
    for (const [key, version] of badgeEntries) {
      const url = badgesMap[key]?.[version];
      if (url) {
        const result = sketchyBadgeSources[url] as SketchyImageResult | undefined;
        const src = result?.dataUrl ?? url;
        const badgeDimensions = fitSketchyDimensions(result?.width ?? badgeSize, result?.height ?? badgeSize, badgeSize);

        badges.push(
          <SketchyEmote
            key={`${key}-${version}`}
            src={src}
            alt={key}
            width={badgeDimensions.width}
            height={badgeDimensions.height}
            roughness={(roughness ?? 2) + 0.4}
            strokeColor={strokeColor}
            backgroundColor={backgroundColor}
            strokeWidth={badgeStrokeWidth}
            animated={false}
            liveSketch={result?.liveSketch}
            boilFrames={result?.frames}
            atlas={result?.atlas}
            frameDurations={result?.frameDurations}
            fitSourceDimensions={result?.liveSketch === true && (result.width == null || result.height == null)}
            sketchFrame={false}
          style={{ marginLeft: 0, marginRight: 0 }}
            shadowEnabled={shadowEnabled}
          />
        );
      }
    }
    for (const badge of message.cosmeticBadges ?? []) {
      const url = badgeImageUrl(badge);
      if (!url) continue;
      const result = sketchyBadgeSources[url] as SketchyImageResult | undefined;
      const src = result?.dataUrl ?? url;
      const badgeDimensions = fitSketchyDimensions(result?.width ?? badgeSize, result?.height ?? badgeSize, badgeSize);
      badges.push(
        <SketchyEmote
          key={`${badge.provider}-${badge.id}`}
          src={src}
          alt={badge.title ?? badge.name ?? `${badge.provider} badge`}
          width={badgeDimensions.width}
          height={badgeDimensions.height}
          roughness={(roughness ?? 2) + 0.4}
          strokeColor={strokeColor}
          backgroundColor={backgroundColor}
          strokeWidth={badgeStrokeWidth}
          animated={false}
          liveSketch={result?.liveSketch}
            boilFrames={result?.frames}
            atlas={result?.atlas}
            frameDurations={result?.frameDurations}
            fitSourceDimensions={result?.liveSketch === true && (result.width == null || result.height == null)}
          sketchFrame={false}
          style={{ marginLeft: 0, marginRight: 0 }}
          shadowEnabled={shadowEnabled}
        />
      );
    }
    for (const { key, label } of nativeRoleFallbacks(message.badgeRefs ?? [], message.cosmeticBadges ?? [])) {
      badges.push(<span key={key} data-native-role={key} className="inline-block whitespace-nowrap leading-tight border border-current rounded-sm px-0.5 font-bold"
        style={{ color: readableInk(strokeColor,backgroundColor), fontSize: Math.max(10, badgeSize * 0.55) }}>{label}</span>);
    }
    return badges;
  }, [message.badges, message.cosmeticBadges, message.badgeRefs, badgesMap, sketchyBadgeSources, badgeSize, roughness, strokeColor, backgroundColor, badgeStrokeWidth, shadowEnabled, sketchyBadges]);

  // Container class names based on chat mode
  const containerClasses = `origin-left chat-message ${modeStyles.wrapper}`;

  const contentClasses = useMemo(() => {
    let base = 'break-words message-content handwritten-content overflow-visible';
    base += enableTextWrapping ? ' whitespace-normal' : ' whitespace-nowrap';
    return base;
  }, [enableTextWrapping]);

  const contentClampStyles = useMemo<React.CSSProperties>(() => {
    const shouldAlwaysShowFullText = chatMode === 'flow' || chatMode === 'bubble' || chatMode === 'comic';
    if (shouldAlwaysShowFullText) {
      return {};
    }

    if (!enableTextWrapping || !maxMessageLines || maxMessageLines <= 0) {
      return {};
    }

    return {
      display: '-webkit-box',
      WebkitBoxOrient: 'vertical',
      WebkitLineClamp: maxMessageLines,
      overflow: 'hidden',
    };
  }, [chatMode, enableTextWrapping, maxMessageLines]);

  const resolvedMessageMaxWidth = useMemo(() => {
    if (maxWidth && Number.isFinite(maxWidth) && maxWidth > 0) {
      return maxWidth;
    }

    return undefined;
  }, [maxWidth]);

  const layoutContext = useMemo(() => {
    const basePadding = (() => {
      switch (messageShape) {
        case 'ellipse':
          return 16;
        case 'cloud':
          return 20;
        case 'diamond':
          return 24;
        case 'arc':
          return 18;
        default:
          return 6;
      }
    })();

    const scaledPadding = basePadding * (1 + (textSizeMultiplier - 1) * 0.5);

    const shouldNormalizeWidth = chatMode === 'flow' || chatMode === 'bubble' || chatMode === 'comic';
    let minWidth: number | undefined;

    if (shouldNormalizeWidth) {
      if (message.isEmoteOnly) {
        minWidth = 110 * emoteSizeMultiplier;
      } else {
        const maxBound = resolvedMessageMaxWidth && Number.isFinite(resolvedMessageMaxWidth)
          ? Math.min(resolvedMessageMaxWidth, 320)
          : 280;

        const shapeWidthBonus =
          messageShape === 'diamond' ? 64 :
          messageShape === 'cloud' ? 48 :
          messageShape === 'ellipse' ? 32 :
          messageShape === 'arc' ? 40 :
          0;

        minWidth = Math.min(maxBound, Math.max(200, maxBound * 0.75) + shapeWidthBonus);
      }
    }

    const baseInset = (() => {
      switch (messageShape) {
        case 'ellipse':
          return { padding: '0.5rem 1rem 0.6rem' };
        case 'cloud':
          return { padding: '0.6rem 1.2rem 0.8rem' };
        case 'diamond':
          return { padding: '0.8rem 1.4rem 0.9rem' };
        case 'arc':
          return { padding: '0.5rem 1.1rem 0.7rem' };
        default:
          return { padding: '0.2rem 0.4rem' };
      }
    })();

    return {
      shapePadding: resolveMessageArtworkPadding(forceHighDensity ? scaledPadding * 0.6 : scaledPadding, messageSpacing),
      resolvedMessageMinWidth: forceHighDensity && minWidth ? minWidth * 0.85 : minWidth,
      shapeContentInsetStyles: forceHighDensity
        ? { padding: '0.1rem 0.3rem 0.15rem' }
        : baseInset,
    };
  }, [
    messageShape,
    textSizeMultiplier,
    emoteSizeMultiplier,
    chatMode,
    message.isEmoteOnly,
    resolvedMessageMaxWidth,
    forceHighDensity,
    messageSpacing,
  ]);

  const shapePadding = layoutContext.shapePadding;
  const resolvedMessageMinWidth = layoutContext.resolvedMessageMinWidth;
  const shapeContentInsetStyles = layoutContext.shapeContentInsetStyles;

  const shouldAllowEmoteOverflow = useMemo(() => {
    return chatMode === 'danmaku' || chatMode === 'horizontal' || emoteSizeMultiplier > 1.35;
  }, [chatMode, emoteSizeMultiplier]);

  const adaptiveDoodleDensity = useMemo(() => {
    if (!doodleEnabled) return 0;

    const messageLength = message.content?.length ?? 0;
    const lengthBonus = Math.min(3, Math.floor(messageLength / 45));
    const emoteBonus = message.isEmoteOnly ? 1 : 0;
    return Math.max(1, Math.min(8, doodleDensity + lengthBonus + emoteBonus));
  }, [doodleEnabled, doodleDensity, message.content, message.isEmoteOnly]);

  const messageSeed = useMemo(() => 
    (message.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) + (messageSeedOffset ?? 0)) % 99999 + 1
  , [message.id, messageSeedOffset]);

  const contentFontPx = 14 * textSizeMultiplier;
  // Reduce excessive multiline gaps at large text sizes while preserving
  // readable line boxes at the smallest text settings.
  const contentLinePx = messageLineHeight(contentFontPx);
  const paintedPaper = sevenTVPaintsEnabled && message.sevenTVPaint?.layers.length ? resolvePaintPaper(backgroundColor) : undefined;
  const contentInk = paintedPaper?.ink ?? readableInk(textColor,backgroundColor);
  const usernameInk = readableInk(userColorMessageBoxes || (printMaterial !== undefined && printMaterial !== "sketch" && printMaterialPalette !== false) ? strokeColor : (message.color || strokeColor),backgroundColor);

  const replyName = (message.reply?.parentDisplayName || message.reply?.parentUsername || '').trim().slice(0, 40);
  const replyQuote = (message.reply?.parentMessageBody || '').trim().slice(0, 80);
  const replyContext = replyName || replyQuote ? `↳ ${replyName ? '@' + replyName + (replyQuote ? ': ' : '') : ''}${replyQuote}` : '';
  const messageTraits = [
    message.traits?.firstMessage === true ? 'First chat' : '',
    message.traits?.highlighted === true ? 'Highlighted' : '',
    message.traits?.customRewardId?.trim() ? 'Reward' : '',
  ].filter(Boolean);

  const scribbleBoxContent = (
    <div className="flex items-start">
      <div
        className="flex-1 min-w-0 flex flex-col gap-1"
        style={{
          ...shapeContentInsetStyles,
          ...(resolvedMessageMaxWidth
            ? { maxWidth: `${String(resolvedMessageMaxWidth - (shapePadding * 2) - 4)}px` }
            : {}),
        }}
      >
        <div data-message-identity className="flex items-center gap-1 min-w-0 flex-wrap mb-0.5">
          {userBadges.length > 0 && (
            <div data-message-badges className="min-w-0 max-w-full flex flex-wrap items-center gap-0.5">
              {userBadges}
            </div>
          )}
           <PaintedUsername
             ref={usernameRef}
             text={message.username}
             fontSize={13 * textSizeMultiplier}
             color={usernameInk}
             paint={sevenTVPaintsEnabled ? message.sevenTVPaint : undefined}
           />
        </div>
        {messageTraits.length > 0 && <div data-message-traits className="flex flex-wrap gap-x-2 leading-snug"
          style={{ color: paintedPaper?.ink ?? readableInk(strokeColor,backgroundColor), fontFamily: resolvedMessageFont, fontSize: Math.max(11,contentFontPx*.8) }}>
          {messageTraits.map(trait => <span key={trait} className="italic underline decoration-dashed underline-offset-2">{trait}</span>)}
        </div>}
        {replyContext && <div data-message-reply dir="auto" className="min-w-0 truncate leading-snug"
          style={{ color: contentInk, fontFamily: resolvedMessageFont, fontSize: Math.max(11,contentFontPx*.85) }}>{replyContext}</div>}
         <span
           ref={contentRef}
           className={`${contentClasses} block mt-1`}
           style={{ 
              color: contentInk,
              fontFamily: resolvedMessageFont,
              fontSize: `${String(contentFontPx)}px`,
              lineHeight: `${String(contentLinePx)}px`,
             ...contentClampStyles,
           }}
         >
          {message.parsedContent ? (
            <MessageContent
              nodes={message.parsedContent}
              emoteSources={sketchyEmoteSources}
              emoteLoading={emoteLoading}
              sketchyEmotes={sketchyEmotes}
              emoteSizeMultiplier={emoteSizeMultiplier}
              emoteInkRoughness={emoteRoughness}
              emoteInkStrokeWidth={emoteStrokeWidth}
              allowOverflow={shouldAllowEmoteOverflow}
              strokeColor={strokeColor}
              backgroundColor={backgroundColor}
              animationSpeed={animationSpeed}
              animateScribble={animateScribble&&(chatMode!=='danmaku'||preview||flightEntered)}
              shadowEnabled={shadowEnabled}
            />
          ) : message.content}
        </span>
      </div>
    </div>
  );

  const messageArtwork = (
        <ScribbleBox
          roughness={roughness}
          bowing={bowing}
          fillStyle={resolvedFillStyle}
          hachureAngle={hachureAngle}
          hachureGap={hachureGap}
          strokeWidth={strokeWidth}
          fillWeight={fillWeight}
          fillShapeRoughnessGain={fillShapeRoughnessGain}
          disableMultiStroke={disableMultiStroke}
          disableMultiStrokeFill={disableMultiStrokeFill}
          preserveVertices={preserveVertices}
          strokeLineDash={strokeLineDash}
          strokeLineDashOffset={strokeLineDashOffset}
          backgroundColor={backgroundColor}
          strokeColor={strokeColor}
          outlineColorOverride={userColorMessageBoxes ? accentColor : undefined}
          paint={sevenTVPaintsEnabled ? message.sevenTVPaint : undefined}
          deferReveal={chatMode==='danmaku'&&!preview&&!flightEntered}
          animated={animateScribble && (chatMode!=='danmaku' || preview || flightEntered)}
          seed={messageSeed}
          boilIntensity={boilIntensity}
          boilFrequency={boilFrequency}
          animationSpeed={animationSpeed}
          variationIntensity={variationIntensity}
          showShadow={shadowEnabled || chatMode === 'comic'}
          shadowIntensity={shadowIntensity}
          showTail={messageTailEnabled || chatMode === 'bubble' || chatMode === 'comic'}
          tailPosition={chatMode === 'comic' ? 'bottom' : 'left'}
          messageShape={messageShape}
          printMaterial={printMaterial}
          padding={shapePadding}
          maxWidth={resolvedMessageMaxWidth}
          minWidth={resolvedMessageMinWidth}
          doodles={doodleEnabled}
          doodleStyle={alertDoodle}
          doodleDensity={adaptiveDoodleDensity}
          curveStepCount={curveStepCount}
          curveFitting={curveFitting}
          fillLineDash={fillLineDash}
          fillLineDashOffset={fillLineDashOffset}
          simplification={simplification}
          dashOffset={dashOffset}
          dashGap={dashGap}
          zigzagOffset={zigzagOffset}
          premium={premiumStyle}
        >
          {scribbleBoxContent}
        </ScribbleBox>
      );

  const deletionMask = message.deletionStyle && (
        <div
          data-delete-mask
          aria-label="Message deleted"
          className="absolute -inset-1 z-20 flex items-center justify-center overflow-hidden rounded-md pointer-events-none"
          style={{
            backgroundColor: backgroundColor || '#171720',
            color: strokeColor,
          }}
        >
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 120 58"
            preserveAspectRatio="none" aria-hidden="true">
            <path data-delete-line d="M 7 44 Q 37 8 112 20" fill="none"
              stroke="currentColor" strokeWidth="5" strokeLinecap="round"
              strokeDasharray="180" strokeDashoffset={message.deletionStyle === 'scribble' ? 180 : 0} />
            <path data-delete-line d="M 8 15 Q 52 52 114 31" fill="none"
              stroke="currentColor" strokeWidth="4" strokeLinecap="round"
              strokeDasharray="180" strokeDashoffset={message.deletionStyle === 'scribble' ? 180 : 0} />
          </svg>
          <span className="relative z-10 px-1 text-center text-[11px] font-black tracking-widest opacity-85">
            Deleted
          </span>
        </div>
      );

  return (
    <div
      ref={containerRef}
      className={containerClasses}
      style={{ ...modeStyles.container, ...(message.deletionStyle && chatMode !== 'danmaku' ? { position: 'relative' as const } : {}) }}
      data-message-id={message.id}
    >
      {chatMode === 'danmaku' ? <div ref={motionRef} data-danmaku-artwork className="relative">
        {messageArtwork}
        {deletionMask}
      </div> : <>
      {chatMode === 'comic' ? <div data-comic-panel
        style={{rotate: `${String((seededRandom(message.id + 'rot') - 0.5) * 6)}deg`, transformOrigin: 'center'}}>
        {messageArtwork}
      </div> : messageArtwork}
      {deletionMask}
      </>}
    </div>
  );
};

const MemoizedChatMessageItem = memo(ChatMessageItem);
MemoizedChatMessageItem.displayName = 'ChatMessageItem';
export default MemoizedChatMessageItem;