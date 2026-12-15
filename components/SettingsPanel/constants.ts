import { DoodleStyle, FillStyle, SketchPreset, StrokeDashPreset, AnimationPreset, ExitAnimation, ChatMode, MessageShape, AnnotationEffect, AppSettings } from '../../types';
import { getImageRoughPreset } from '../../utils/imageRoughProfiles';

export const DOODLE_STYLES: { id: DoodleStyle; label: string }[] = [
  { id: 'random', label: 'Random Mix' },
  { id: 'hearts', label: 'Hearts ❤️' },
  { id: 'stars', label: 'Stars ⭐' },
  { id: 'sparkles', label: 'Sparkles ✨' },
  { id: 'arrows', label: 'Arrows →' },
  { id: 'swirls', label: 'Swirls 🌀' },
  { id: 'scribbles', label: 'Scribbles 〰️' },
  { id: 'underlines', label: 'Underlines __' },
  { id: 'asterisks', label: 'Asterisks ✱' },
  { id: 'checkmarks', label: 'Checkmarks ✓' },
  { id: 'lightning', label: 'Lightning ⚡' },
  { id: 'bubbles', label: 'Bubbles 💭' },
  { id: 'music', label: 'Music 🎵' },
  { id: 'clouds', label: 'Clouds ☁️' },
  { id: 'dividers', label: 'Dividers ─' },
  { id: 'none', label: 'None' },
];

export const FILL_STYLES: { id: FillStyle; label: string }[] = [
  { id: 'random', label: 'Random (per message)' },
  { id: 'hachure', label: 'Hachure (Lines)' },
  { id: 'solid', label: 'Solid' },
  { id: 'zigzag', label: 'Zigzag' },
  { id: 'cross-hatch', label: 'Cross-Hatch' },
  { id: 'dots', label: 'Dots' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'zigzag-line', label: 'Zigzag Lines' },
];

export const SKETCH_PRESET_OPTIONS: { id: Exclude<SketchPreset, 'custom'>; label: string; icon: string; desc: string }[] = [
  { id: 'pencil', label: 'Pencil', icon: '✏️', desc: 'Tight lines, light hatch, notebook feel' },
  { id: 'pen', label: 'Pen', icon: '🖊️', desc: 'Clean ink outlines with crisp fills' },
  { id: 'crayon', label: 'Crayon', icon: '🖍️', desc: 'Chunky, noisy strokes with playful texture' },
  { id: 'marker', label: 'Marker', icon: '🖌️', desc: 'Bold poster-like blocks and heavy edges' },
  { id: 'charcoal', label: 'Charcoal', icon: '⬛', desc: 'Dense cross-hatch and rough smoky weight' },
  { id: 'chalk', label: 'Chalk', icon: '🤍', desc: 'Broken dusty edges with dashed grain' },
  { id: 'watercolor', label: 'Watercolor', icon: '🎨', desc: 'Soft dotted fill with flowing contours' },
];

export const STROKE_DASH_PRESETS_UI: { id: StrokeDashPreset; label: string; preview: string }[] = [
  { id: 'solid', label: 'Solid', preview: '━━━━━━━━' },
  { id: 'dotted', label: 'Dotted', preview: '• • • • • •' },
  { id: 'dashed', label: 'Dashed', preview: '— — — —' },
  { id: 'long-dash', label: 'Long Dash', preview: '——  ——  ——' },
  { id: 'dash-dot', label: 'Dash-Dot', preview: '—•—•—•' },
  { id: 'morse', label: 'Morse', preview: '—••—••' },
  { id: 'custom', label: 'Custom', preview: '...' },
];

export const ANIMATION_PRESETS: { id: AnimationPreset; label: string; desc: string }[] = [
  { id: 'paper-slide', label: '📄 Paper Slide', desc: 'A loose note slides in slightly crooked and settles by hand.' },
  { id: 'handwritten', label: '✍️ Handwritten', desc: 'Message fragments appear in a quick hand-drawn sequence.' },
  { id: 'stamp', label: '🔖 Stamp', desc: 'A firm rubber-stamp arrival with one restrained compression.' },
  { id: 'wobble', label: '〰️ Wobble', desc: 'Small imperfect rotations settle like a hand-placed scrap.' },
  { id: 'drop', label: '⬇️ Drop In', desc: 'A loose note drops a short distance and lands softly.' },
  { id: 'fold', label: '🗒️ Paper Unfold', desc: 'Opens vertically from the top edge like folded paper.' },
  { id: 'typewriter', label: '⌨️ Typewriter', desc: 'Text fragments reveal in sequence without moving the card.' },
  { id: 'none', label: '⏸️ None', desc: 'No entry animation.' },
];

export const EXIT_ANIMATIONS: { id: ExitAnimation; label: string; desc: string }[] = [
  { id: 'fade', label: 'Paper Fade', desc: 'Softly loses ink while drifting a few pixels.' },
  { id: 'slide', label: 'Slide Away', desc: 'The note is nudged sideways out of the stack.' },
  { id: 'crumple', label: 'Crumple', desc: 'Compresses asymmetrically like a small paper crumple.' },
  { id: 'wipe', label: 'Erase / Wipe', desc: 'Erases across the message like a rough paper wipe.' },
  { id: 'float', label: 'Float Away', desc: 'Drifts upward with a slight crooked rotation.' },
  { id: 'none', label: 'Instant', desc: 'No exit animation.' },
];

export const MESSAGE_SHAPES: { id: MessageShape; label: string; desc: string }[] = [
  { id: 'rectangle', label: 'Rectangle', desc: 'Classic card edges' },
  { id: 'rounded', label: 'Rounded', desc: 'Soft handmade card' },
  { id: 'ellipse', label: 'Ellipse', desc: 'Oval comic balloon' },
  { id: 'diamond', label: 'Diamond', desc: 'Faceted gem shape with a readable center' },
  { id: 'cloud', label: 'Cloud', desc: 'Fluffy speech cloud' },
  { id: 'arc', label: 'Arc', desc: 'Arched-top speech panel' },
];

export const CHAT_MODES: { id: ChatMode; label: string; desc: string }[] = [
  { id: 'vertical', label: 'Vertical', desc: 'Stack messages vertically' },
  { id: 'horizontal', label: 'Horizontal', desc: 'Messages scroll horizontally' },
  { id: 'flow', label: 'Flow', desc: 'Wrap messages across rows' },
  { id: 'danmaku', label: 'Danmaku', desc: 'Messages fly across screen' },
  { id: 'bubble', label: 'Bubble', desc: 'Speech bubble style' },
  { id: 'comic', label: 'Comic', desc: 'Comic panel style' },
];

export const DIMENSION_PRESETS_UI: { id: 'auto' | 'small' | 'medium' | 'large' | 'custom'; label: string; emoji: string; desc: string }[] = [
  { id: 'auto', label: 'Auto', emoji: '📏', desc: 'Size by content' },
  { id: 'small', label: 'Small', emoji: '📱', desc: '200px max width' },
  { id: 'medium', label: 'Medium', emoji: '💬', desc: '320px max width' },
  { id: 'large', label: 'Large', emoji: '🖥️', desc: '480px max width' },
  { id: 'custom', label: 'Custom', emoji: '⚙️', desc: 'Set your own width' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  platform: 'twitch',
  chatProvider: 'auto',
  channel: '',
  youtubeVideoId: '',
  maxMessages: 15,
  hideAfter: 20000,
  messageSpacing: 16,
  opacity: 1,
  exitEdgeFade: 0,

  // Rough.js styling - Core
  roughness: 2,
  bowing: 1,
  messageSeedOffset: 0,
  fillStyle: 'hachure',
  hachureAngle: -41,
  hachureGap: 4,
  strokeWidth: 2,
  sketchPreset: 'pen',
  disableMultiStroke: false,
  disableMultiStrokeFill: false,
  preserveVertices: false,
  fillWeight: 1,
  fillShapeRoughnessGain: 0.8,
  emoteStrokeWidth: 1.2,
  badgeStrokeWidth: 1.5,
  strokeLineDashOffset: 0,

  // Rough.js - Curve settings
  curveStepCount: 9,
  curveFitting: 0.95,

  // Rough.js - Fill dash & simplification
  fillLineDash: [],
  fillLineDashOffset: 0,
  simplification: 0,

  // Rough.js - Fill style specific
  dashOffset: -1,  // -1 means use hachureGap
  dashGap: -1,     // -1 means use hachureGap
  zigzagOffset: -1,// -1 means use hachureGap

  // Rough.js styling - Stroke Dash
  strokeDashPreset: 'solid',
  customStrokeDash: [],

  // Animations
  animateScribble: true,
  entryAnimation: 'paper-slide',
  exitAnimation: 'crumple',
  deleteAnimation: 'mix',
  boilIntensity: 3,
  animationSpeed: 1,
  variationIntensity: 5,  // 0-10: controls per-frame variation for natural hand-drawn feel

  // Theme
  themeColor: '#6750a4',
  alertDoodle: 'random',

  // Advanced
  triggerRules: [],
  localStickers: [],
  chatMode: 'vertical',

  // Doodle settings
  doodleEnabled: false,
  doodleDensity: 2,

  // Message styling
  messageTailEnabled: false,
  shadowEnabled: false,
  shadowIntensity: 5,
  messageShape: 'rectangle',
  printMaterial: 'sketch',
  printMaterialPalette: true,
  userColorMessageBoxes: false,
  sevenTVPaintsEnabled: true,
  sketchyEmotes: false,
  sketchyBadges: false,
  linkImageRoughSettings: false,
  optimizeLongEmotes: true,
  emoteFrameThreshold: 60,
  emoteRoughness: getImageRoughPreset('emote','noto').roughness,
  emoteFillWeight: getImageRoughPreset('emote','noto').fillWeight,
  badgeFillWeight: getImageRoughPreset('badge','fine').fillWeight,
  imageVectorStyle: 'noto',
  imageRoughOptions: getImageRoughPreset('emote','noto').roughOptions,
  badgeRoughness: getImageRoughPreset('badge','fine').roughness,
  badgeRoughOptions: getImageRoughPreset('badge','fine').roughOptions,
  autoHighlightKeywords: false,
  autoHighlightUsers: false,
  autoHighlightNumbers: false,
  autoHighlightEmotes: false,
  annotationStyle: 'highlight',

  // Message Dimensions & Layout
  dimensionPreset: 'auto',
  customMessageWidth: 400,
  emoteSizeMultiplier: 1,
  badgeSizeMultiplier: 1,
  textSizeMultiplier: 1.2,
  enableTextWrapping: true,
  maxMessageLines: 0,  // 0 = unlimited
  messageFont: 'Mansalva',
  boilFrequency: 3,
  annotationStagger: 50,
  forceHighDensity: false
};
