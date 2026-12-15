
import React from 'react';
import type { ImageRoughSettings } from './vendor/svg-roughifier/src/roughSettings';
import type { Badge, ChatMessage as ChatbusMessage } from '@myrqyry/chatbus';

export type PrintMaterial = 'sketch' | 'risograph' | 'linocut' | 'cyanotype' | 'xerox' | 'collage';

export interface LocalSticker { code: string; url: string }

export interface EmoteEntry {
  isLocalSticker?: boolean;
  url: string;
  width?: number;
  height?: number;
  isZeroWidth?: boolean;
  modifier?: 'hidden';
  modifierFlags?: number;
  provider?: 'bttv';
  zeroWidthOffsets?: string[];
}

export interface EmoteMap {
  [code: string]: EmoteEntry;
}

export interface BadgeMap {
  [setId: string]: {
    [version: string]: string;
  };
}

export interface InkAtlasTile {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface InkAtlasPage {dataUrl:string;width:number;height:number}
export interface InkAtlas {pages:InkAtlasPage[];frames:InkAtlasTile[]}

export interface SketchyImageResult {
  dataUrl: string;
  frames?: string[]; // Standalone SVG boil frames (still artwork)
  atlas?: InkAtlas; // Lossless animated artwork pages and ordered tile references
  frameDurations?: number[]; // Per-frame GIF/WebP delays in milliseconds
  /** Conversion unavailable: original artwork is retained, including native motion. */
  liveSketch?: boolean;
  width?: number;
  height?: number;
}

export interface EmoteLayer { src: string; alt: string }

export type ParsedMessageNode =
  | { type: 'text'; content: string; annotation?: string }
  | { type: 'link'; content: string; href: string; annotation?: string; showArrow?: boolean; color?: string }
  | { type: 'emote'; src: string; alt: string; annotation?: string; id?: string; isUnicodeEmoji?: boolean; isLocalSticker?: boolean; overlays?: EmoteLayer[]; modifiers?: string[]; modifier?: 'hidden'; ffzEffects?: number; provider?: 'bttv'; bttvEffects?: number; noGapBefore?: boolean; noGapAfter?: boolean }
  | { type: 'custom-underline'; content: string; color: string; annotation?: string }
  | { type: 'space'; annotation?: string; count?: number };

export type ParsedMessage = ParsedMessageNode[];

/** Visual layers are composited independently so v4 opacity is not global. */
export interface SevenTVPaintVisualLayer {
  backgroundImage?: string;
  color?: string;
  opacity: number;
}
export interface SevenTVPaint {
  layers: SevenTVPaintVisualLayer[]; // 7TV order is bottom-to-top
  filter?: string; // Final alpha-following shadow effects
}

export interface TwitchMessageTags {
  id?: string;
  'display-name'?: string;
  username?: string;
  color?: string;
  emotes?: { [id: string]: string[] } | null;
  badges?: { [key: string]: string | undefined } | null;
  mod?: boolean;
  subscriber?: boolean;
  'user-id'?: string;
}

export type ChatSourcePlatform = 'twitch' | 'kick' | 'youtube' | 'tiktok';

export type DeleteAnimation = 'mix' | 'scribble' | 'crumple' | 'none';
export type DeleteAnimationStyle = 'scribble' | 'crumple';

export interface ChatMessage {
  id: string;
  username: string;
  color: string;
  content: string;
  message: string;
  parsedContent: ParsedMessage;
  badges: { [key: string]: string } | null;
  timestamp: number;
  platformUserId?: string;
  platform?: ChatbusMessage['platform'];
  channelId?: string;
  channelName?: string;
  reply?: ChatbusMessage['reply'];
  traits?: ChatbusMessage['traits'];
  source?: ChatbusMessage['source'];
  badgeRefs?: ChatbusMessage['user']['badgeRefs'];
  cosmeticBadges?: Badge[]; // Resolved native and third-party user images from Chatbus
  sevenTVPaint?: SevenTVPaint; // 7TV v4 layers for username and message bubble
  /** Transient moderation state; never persisted to chat history. */
  deletionStyle?: DeleteAnimationStyle;
  isEmoteOnly?: boolean;
  isMod?: boolean;
  isSub?: boolean;
  sessionGen?: number;          // Connection generation for stale-update guard
}

export interface SystemEvent {
  id: string;
  type: 'sub' | 'resub' | 'subgift' | 'submysterygift' | 'raid' | 'bits' | 'follow' | 'hosted' | 'redeem';
  user: string;
  message: string;
  count?: number;
  streakMonths?: number;
  recipient?: string;
  gifter?: string;
  rewardName?: string;
}

// === ROUGH.JS COMPLETE OPTIONS ===
export type FillStyle =
  | 'hachure'
  | 'solid'
  | 'zigzag'
  | 'cross-hatch'
  | 'dots'
  | 'dashed'
  | 'zigzag-line'
  | 'random';

export interface RoughOptions {
  // Core sketch feel
  roughness: number;              // 0 = perfect, 1 = default, higher = rougher
  bowing: number;                 // 0 = straight lines, higher = curvier
  seed: number;                   // For reproducible randomness (0 = random)

  // Stroke settings
  strokeWidth: number;            // Width of strokes in pixels
  strokeLineDash: number[];       // Dashed stroke pattern [dash, gap, sequence]
  strokeLineDashOffset: number;   // Offset for dashed stroke

  // Fill settings
  fillStyle: FillStyle;           // Fill pattern style
  fillWeight: number;             // Width of hachure lines (default: strokeWidth/2)
  fillShapeRoughnessGain: number; // Extra roughness for fill shapes (default: 0.8)
  fillLineDash: number[];         // Dashed fill pattern
  fillLineDashOffset: number;     // Offset for dashed fill

  // Hachure-specific
  hachureAngle: number;           // Angle of hachure lines in degrees (default: -41)
  hachureGap: number;             // Gap between hachure lines (default: strokeWidth * 4)

  // Curve settings
  curveStepCount: number;         // Points to approximate curves (default: 9)
  curveFitting: number;           // Accuracy of curves 0-1 (default: 0.95)

  // Path simplification
  simplification: number;         // For SVG paths, 0-1 to simplify complex shapes

  // Multi-stroke options
  disableMultiStroke: boolean;    // Single stroke per line (cleaner look)
  disableMultiStrokeFill: boolean;// Single stroke for fills
  preserveVertices: boolean;      // Don't randomize endpoints

  // Fill style specific
  dashOffset: number;             // Dash length for 'dashed' fillStyle
  dashGap: number;                // Gap between dashes
  zigzagOffset: number;           // Width of zigzag triangles
}

// === GSAP ANIMATION PRESETS ===
export type AnimationPreset =
  | 'paper-slide' // Loose paper/card slides into place
  | 'handwritten' // Hand-drawn content reveal
  | 'stamp'       // Rubber-stamp-like settle
  | 'wobble'      // Restrained hand-settle wobble
  | 'drop'        // Loose note drops into place
  | 'fold'        // Paper unfolds from its top edge
  | 'typewriter'  // Fragment-by-fragment text reveal
  | 'none';       // No animation

export type ExitAnimation =
  | 'fade'        // Soft paper fade/drift
  | 'slide'       // Paper slides away
  | 'crumple'     // Paper crumple collapse
  | 'wipe'        // Erase/wipe across the paper
  | 'float'       // Loose paper drifts away
  | 'none';       // Just disappear

// === THEME & STYLE TYPES ===
export type DoodleStyle =
  | 'random'
  | 'hearts'
  | 'stars'
  | 'sparkles'
  | 'arrows'
  | 'swirls'
  | 'lightning'
  | 'bubbles'
  | 'music'
  | 'clouds'
  | 'scribbles'
  | 'asterisks'
  | 'checkmarks'
  | 'underlines'
  | 'dividers'
  | 'none';

// === PREMIUM STYLES ===
export interface PremiumStyle {
  borderMorph?: {
    shapes: MessageShape[];
    interval: number;
  };
  glow?: {
    color: string;
    intensity: number;
    pulse: boolean;
    pulseSpeed: number;
  };
  fill?: {
    type: 'gradient' | 'cycle';
    colors: string[];
    speed: number;
  };
  particles?: {
    shapes: ('sparkle' | 'heart' | 'star' | 'flame' | 'snowflake' | 'note')[];
    density: number;
    speed: number;
    color?: string;
  };
  doodles?: {
    style: DoodleStyle;
    density: number;
    animated: boolean;
  };
  entry?: {
    preset: AnimationPreset;
    duration: number;
  };
}
export type ChatMode = 'vertical' | 'horizontal' | 'danmaku' | 'bubble' | 'comic' | 'flow';
export type MessageShape = 'rectangle' | 'rounded' | 'ellipse' | 'diamond' | 'cloud' | 'arc';

// === MESSAGE DIMENSION PRESETS ===
export type DimensionPreset = 'auto' | 'small' | 'medium' | 'large' | 'custom';

export interface DimensionConfig {
  preset: DimensionPreset;
  customWidth?: number;  // Only used when preset is 'custom'
  maxWidth: number;      // Maximum width before wrapping
  maxHeight?: number;    // Optional max height
}

// Dimension preset configurations
export const DIMENSION_PRESETS: Record<Exclude<DimensionPreset, 'custom'>, { maxWidth: number; label: string }> = {
  auto: { maxWidth: Infinity, label: 'Auto (no limit)' },
  small: { maxWidth: 200, label: 'Small (200px)' },
  medium: { maxWidth: 320, label: 'Medium (320px)' },
  large: { maxWidth: 480, label: 'Large (480px)' },
};

// === ROUGH-NOTATION TYPES (Full library support) ===
export type AnnotationEffect = 
  | 'underline'       // Sketchy underline
  | 'box'             // Box around element
  | 'circle'          // Circle around element
  | 'highlight'       // Highlighter effect
  | 'strike-through'  // Horizontal line through
  | 'crossed-off'     // X mark through element
  | 'bracket'         // Brackets around element
  | 'custom-underline';

export type BracketPosition = 'left' | 'right' | 'top' | 'bottom';

// Annotation effect options with labels for UI
export const ANNOTATION_EFFECT_OPTIONS: { id: AnnotationEffect; label: string; emoji: string }[] = [
  { id: 'highlight', label: 'Highlight', emoji: '🖍️' },
  { id: 'underline', label: 'Underline', emoji: '⎯' },
  { id: 'custom-underline', label: 'Custom Underline', emoji: '〰️' },
  { id: 'box', label: 'Box', emoji: '▢' },
  { id: 'circle', label: 'Circle', emoji: '◯' },
  { id: 'bracket', label: 'Bracket', emoji: '【' },
  { id: 'strike-through', label: 'Strike Through', emoji: '✂️' },
  { id: 'crossed-off', label: 'Crossed Off', emoji: '❌' },
];

export interface TriggerRule {
  id: string;
  type: 'keyword' | 'user' | 'role' | 'bits' | 'emote';
  pattern: string;
  effect: AnnotationEffect;
  intensity?: number;          // 1-10 scale for effect intensity
  color?: string;              // Custom annotation color
  brackets?: BracketPosition[]; // For bracket type: which sides
  rtl?: boolean;               // Right-to-left animation
  multiline?: boolean;         // Annotate each line separately
}

// === SKETCH STYLE PRESETS ===
export type SketchPreset = 
  | 'pencil'      // Light, clean lines
  | 'crayon'      // Rough, colorful
  | 'pen'         // Bold, confident strokes
  | 'marker'      // Wide, solid fills
  | 'charcoal'    // Dark, smudgy
  | 'chalk'       // Light strokes on dark
  | 'watercolor'  // Soft, flowing
  | 'custom';     // User-defined

export interface SketchStyle {
  preset: SketchPreset;
  roughOptions: Partial<RoughOptions>;
}

// === STROKE DASH PRESETS ===
export type StrokeDashPreset = 
  | 'solid'           // No dashes
  | 'dotted'          // Small dots
  | 'dashed'          // Standard dashes
  | 'long-dash'       // Longer dashes
  | 'dash-dot'        // Alternating dash and dot
  | 'morse'           // Morse code style
  | 'custom';         // User-defined

// Stroke dash patterns [dash, gap, dash, gap, sequence]
export const STROKE_DASH_PATTERNS: Record<StrokeDashPreset, number[]> = {
  'solid': [],
  'dotted': [2, 4],
  'dashed': [8, 4],
  'long-dash': [16, 6],
  'dash-dot': [12, 4, 2, 4],
  'morse': [16, 4, 4, 4, 4, 4],
  'custom': [],
};

// === MESSAGE RENDER CONFIG (consolidated props for ChatMessageItem) ===
// Consolidates all render-only settings to avoid prop drilling
export interface MessageRenderConfig {
  // Display
  messageSpacing?: number;
  maxWidth?: number;
  emoteSizeMultiplier: number;
  badgeSizeMultiplier: number;
  textSizeMultiplier: number;
  enableTextWrapping: boolean;
  maxMessageLines: number;
  messageFont: string;

  // Rough.js Styling - Core
  roughness: number;
  bowing: number;
  messageSeedOffset: number; // Preserves per-message variation while allowing deterministic retuning
  fillStyle: FillStyle;
  hachureAngle: number;
  hachureGap: number;
  strokeWidth: number;
  disableMultiStroke: boolean;
  disableMultiStrokeFill: boolean;
  preserveVertices: boolean;
  fillWeight: number;
  fillShapeRoughnessGain: number;
  emoteStrokeWidth: number;
  badgeStrokeWidth: number;
  strokeLineDashOffset: number;
  strokeLineDash: number[];

  // Rough.js - Curve settings
  curveStepCount: number;
  curveFitting: number;

  // Rough.js - Fill dash & simplification
  fillLineDash: number[];
  fillLineDashOffset: number;
  simplification: number;

  // Rough.js - Fill style specific
  dashOffset: number;
  dashGap: number;
  zigzagOffset: number;

  // Animations
  entryAnimation: AnimationPreset;
  exitAnimation: ExitAnimation;
  animationSpeed: number;
  boilIntensity: number;
  variationIntensity: number;
  animateScribble: boolean;

  // Theme
  themeColor: string;

  // Doodles
  doodleEnabled: boolean;
  doodleDensity: number;
  alertDoodle: DoodleStyle;

  // Message styling
  messageTailEnabled: boolean;
  shadowEnabled: boolean;
  shadowIntensity: number;
  messageShape: MessageShape;
  printMaterial?: PrintMaterial;
  printMaterialPalette?: boolean;
  userColorMessageBoxes: boolean;
  sevenTVPaintsEnabled: boolean;
  sketchyEmotes: boolean;
  sketchyBadges: boolean;
  linkImageRoughSettings: boolean; // Use the same Rough ink for emotes, Unicode emoji, and badges
  optimizeLongEmotes: boolean;
  emoteFrameThreshold: number;
  emoteRoughness: number; // Independent from message/badge roughness, range 0.2–5
  emoteFillWeight: number; // Rough.js emote hatching weight
  badgeFillWeight: number; // Alpha-clipped badge fill stroke weight
  imageVectorStyle: 'classic' | 'noto'; // Live emote and badge vector treatment
  imageRoughOptions: ImageRoughSettings; // Emote/Unicode Noto controls; badges resolve these when linked
  badgeRoughness: number; // Badge roughness independent of message roughness
  badgeRoughOptions: ImageRoughSettings; // Separate detailed badge hatching controls

  // Smart Annotations
  autoHighlightKeywords: boolean;
  autoHighlightUsers: boolean;
  autoHighlightNumbers: boolean;
  autoHighlightEmotes: boolean;
  annotationStyle: AnnotationEffect;

  // Animation Fine-tuning
  boilFrequency?: number;         // Controls how fast the "hand-drawn" jitter moves
  annotationStagger?: number;    // Adds delay between multiple annotations (ms)
  forceHighDensity?: boolean;    // Removes extra padding for tighter "terminal" feel

  // Premium
  premiumStyle?: PremiumStyle;
}

// === COMPLETE APP SETTINGS ===
export interface AppSettings {
  // Connection
  platform: ChatSourcePlatform;
  chatProvider: 'auto' | 'chatbus' | 'chatterino';
  channel: string;
  youtubeVideoId: string;

  // Display
  maxMessages: number;
  hideAfter: number;
  messageSpacing: number;        // 0–48 whole px; mode-relative gaps in overlay
  opacity: number;
  exitEdgeFade: number;          // 0–40%; softens the automatic old-message exit edge

  // Rough.js Styling - Core
  roughness: number;
  bowing: number;
  messageSeedOffset: number; // Preserves per-message variation while allowing deterministic retuning
  fillStyle: FillStyle;
  hachureAngle: number;
  hachureGap: number;
  strokeWidth: number;
  sketchPreset: SketchPreset;
  disableMultiStroke: boolean;
  disableMultiStrokeFill: boolean;
  preserveVertices: boolean;
  fillWeight: number;
  fillShapeRoughnessGain: number;
  emoteStrokeWidth: number;
  badgeStrokeWidth: number;
  strokeLineDashOffset: number;

  // Rough.js Styling - Stroke Dash
  strokeDashPreset: StrokeDashPreset;
  customStrokeDash: number[];   // For custom dash pattern

  // Rough.js - Curve settings
  curveStepCount: number;
  curveFitting: number;

  // Rough.js - Fill dash & simplification
  fillLineDash: number[];
  fillLineDashOffset: number;
  simplification: number;

  // Rough.js - Fill style specific
  dashOffset: number;
  dashGap: number;
  zigzagOffset: number;

  // Animations (GSAP)
  animateScribble: boolean;
  entryAnimation: AnimationPreset;
  exitAnimation: ExitAnimation;
  deleteAnimation: DeleteAnimation;
  boilIntensity: number;     // 0-10 jitter/boil effect
  animationSpeed: number;    // 0.5x to 2x multiplier
  variationIntensity: number; // 0-10: per-frame variation for natural hand-drawn feel (inspired by handwritten.js)

  // Theme
  themeColor: string;
  alertDoodle: DoodleStyle;

  // Advanced
  triggerRules: TriggerRule[];
  localStickers?: LocalSticker[];
  chatMode: ChatMode;

  // Doodle settings
  doodleEnabled: boolean;
  doodleDensity: number;     // 1-5 doodles per message

  // Message styling
  messageTailEnabled: boolean;  // Speech bubble tail
  shadowEnabled: boolean;       // Drop shadow
  shadowIntensity: number;      // 1-10
  messageShape: MessageShape;
  printMaterial: PrintMaterial;
  printMaterialPalette: boolean;
  userColorMessageBoxes: boolean;
  sevenTVPaintsEnabled: boolean;
  sketchyEmotes: boolean;
  sketchyBadges: boolean;
  linkImageRoughSettings: boolean; // Use the same Rough ink for emotes, Unicode emoji, and badges
  optimizeLongEmotes: boolean;
  emoteFrameThreshold: number;
  emoteRoughness: number; // Independent from message/badge roughness, range 0.2–5
  emoteFillWeight: number; // Rough.js emote hatching weight
  badgeFillWeight: number; // Alpha-clipped badge fill stroke weight
  imageVectorStyle: 'classic' | 'noto'; // Live emote and badge vector treatment
  imageRoughOptions: ImageRoughSettings; // Emote/Unicode Noto controls; badges resolve these when linked
  badgeRoughness: number; // Badge roughness independent of message roughness
  badgeRoughOptions: ImageRoughSettings; // Separate detailed badge hatching controls

  // Smart Annotations
  autoHighlightKeywords: boolean;
  autoHighlightUsers: boolean;
  autoHighlightNumbers: boolean;
  autoHighlightEmotes: boolean;
  annotationStyle: AnnotationEffect;

  // Message Dimensions & Layout
  dimensionPreset: DimensionPreset;
  customMessageWidth: number;      // Only used when dimensionPreset is 'custom'
  emoteSizeMultiplier: number;     // 0.5x - 3x
  badgeSizeMultiplier: number;     // 0.5x - 3x
  textSizeMultiplier: number;      // 0.7x - 3x
  enableTextWrapping: boolean;     // Wrap text to newlines
  maxMessageLines: number;         // Max lines before truncation (0 = unlimited)
  messageFont: string;             // Hand-drawn Google Font
  boilFrequency: number;           // Controls how fast the "hand-drawn" jitter moves
  annotationStagger: number;       // Adds delay between multiple annotations (ms)
  forceHighDensity: boolean;       // Removes extra padding for tighter "terminal" feel

  // Premium
  premiumStyle?: PremiumStyle;
}

// === SCRIBBLE BOX COMPLETE PROPS ===
export interface ScribbleBoxProps {
  children: React.ReactNode;
  className?: string;

  // Rough.js Options - Core
  roughness?: number;
  bowing?: number;
  fillStyle?: FillStyle;
  fillWeight?: number;
  hachureAngle?: number;
  hachureGap?: number;
  strokeWidth?: number;
  seed?: number;
  disableMultiStroke?: boolean;
  disableMultiStrokeFill?: boolean;
  preserveVertices?: boolean;

  // Rough.js Options - Stroke Dash
  strokeLineDash?: number[];
  strokeLineDashOffset?: number;
  fillShapeRoughnessGain?: number;

  // Rough.js - Curve settings
  curveStepCount?: number;
  curveFitting?: number;

  // Rough.js - Fill dash & simplification
  fillLineDash?: number[];
  fillLineDashOffset?: number;
  simplification?: number;

  // Rough.js - Fill style specific
  dashOffset?: number;
  dashGap?: number;
  zigzagOffset?: number;

  // Colors
  backgroundColor?: string;
  strokeColor?: string;
  /** Explicit ink for a user's bubble outline (bypasses theme brightening). */
  outlineColorOverride?: string;
  /** Ordered 7TV v4 layers applied across the complete message shape. */
  paint?: SevenTVPaint;
  fillColor?: string;
  backdropOpacity?: number;  // 0-1, controls backdrop rectangle opacity (default 0.6)

  // Animation
  animated?: boolean;
  deferReveal?: boolean;
  animationPreset?: AnimationPreset;
  boilIntensity?: number;
  boilFrequency?: number;
  animationSpeed?: number;
  variationIntensity?: number;  // 0-10: How much each frame varies (like handwritten.js's 6 char variations)

  // Doodles
  doodles?: boolean;
  doodleStyle?: DoodleStyle;
  doodleDensity?: number;

  // Layout
  padding?: number;
  borderRadius?: number;
  messageShape?: MessageShape;
  printMaterial?: PrintMaterial;

  // Dimensions
  maxWidth?: number;        // Maximum width constraint
  minWidth?: number;        // Minimum width
  maxHeight?: number;       // Maximum height (with overflow handling)

  // Effects
  showShadow?: boolean;
  shadowIntensity?: number;
  showTail?: boolean;
  tailPosition?: 'left' | 'right' | 'bottom';

  // Premium
  premium?: PremiumStyle;
}

// Default values for Rough.js options (from Rough.js source)
const DEFAULT_ROUGH_OPTIONS: RoughOptions = {
  // Core sketch feel
  roughness: 1,
  bowing: 1,
  seed: 0,

  // Stroke settings
  strokeWidth: 1,
  strokeLineDash: [],
  strokeLineDashOffset: 0,

  // Fill settings
  fillStyle: 'hachure',
  fillWeight: -1,  // -1 means strokeWidth / 2
  fillShapeRoughnessGain: 0.8,
  fillLineDash: [],
  fillLineDashOffset: 0,

  // Hachure-specific
  hachureAngle: -41,
  hachureGap: -1,  // -1 means strokeWidth * 4

  // Curve settings
  curveStepCount: 9,
  curveFitting: 0.95,

  // Path simplification
  simplification: 0,

  // Multi-stroke options
  disableMultiStroke: false,
  disableMultiStrokeFill: false,
  preserveVertices: false,

  // Fill style specific
  dashOffset: -1,  // -1 means use hachureGap
  dashGap: -1,     // -1 means use hachureGap
  zigzagOffset: -1,// -1 means use hachureGap
};

// Preset configurations for different sketch styles
export const SKETCH_PRESETS: Record<SketchPreset, Partial<RoughOptions>> = {
  pencil: {
    roughness: 0.45,
    bowing: 0.25,
    strokeWidth: 1,
    fillStyle: 'hachure',
    hachureGap: 6,
    hachureAngle: -12,
    fillWeight: 0.8,
    fillShapeRoughnessGain: 0.25,
    disableMultiStroke: true,
    disableMultiStrokeFill: true,
    preserveVertices: true,
  },
  crayon: {
    roughness: 3.6,
    bowing: 2.6,
    strokeWidth: 2.8,
    fillStyle: 'zigzag',
    hachureGap: 2,
    fillWeight: 2.2,
    fillShapeRoughnessGain: 1.3,
    disableMultiStroke: false,
    disableMultiStrokeFill: false,
  },
  pen: {
    roughness: 0.9,
    bowing: 0.45,
    strokeWidth: 1.7,
    fillStyle: 'solid',
    fillShapeRoughnessGain: 0.15,
    disableMultiStroke: true,
    disableMultiStrokeFill: true,
    preserveVertices: true,
  },
  marker: {
    roughness: 0.25,
    bowing: 0.15,
    strokeWidth: 3.8,
    fillStyle: 'solid',
    fillWeight: 2.8,
    fillShapeRoughnessGain: 0,
    disableMultiStroke: true,
    disableMultiStrokeFill: true,
    preserveVertices: true,
  },
  charcoal: {
    roughness: 3.1,
    bowing: 1.7,
    strokeWidth: 3.2,
    fillStyle: 'cross-hatch',
    hachureAngle: -55,
    hachureGap: 1.5,
    fillWeight: 2.6,
    fillShapeRoughnessGain: 1.6,
  },
  chalk: {
    roughness: 2.4,
    bowing: 0.9,
    strokeWidth: 2.3,
    fillStyle: 'dashed',
    hachureGap: 6,
    fillWeight: 1.4,
    dashOffset: 5,
    dashGap: 6,
    disableMultiStrokeFill: true,
  },
  watercolor: {
    roughness: 1.2,
    bowing: 2.8,
    strokeWidth: 1.1,
    fillStyle: 'dots',
    hachureGap: 5,
    fillWeight: 3.5,
    fillShapeRoughnessGain: 0.4,
    disableMultiStroke: true,
  },
  custom: {},
};

// Use content-first, bounded padding. The old ellipse/diamond inscribed-rect
// formula depended on the measured box height, but height itself depends on
// text wrapping, which depends on horizontal padding. That circular feedback
// collapsed paragraphs into one-character columns.
// Silhouettes now wrap AROUND the content's rectangular layout region.
export const getShapeContentInset = (
  shape: MessageShape,
  _w: number,
  _h: number,
  base: number
): { px: number; py: number } => {
  const py = base + 8;
  const extra = shape === 'ellipse' ? 24
    : shape === 'diamond' ? 20
    : shape === 'cloud' ? 22
    : shape === 'arc' ? 20
    : 16;
  return { px: base + extra, py };
};
