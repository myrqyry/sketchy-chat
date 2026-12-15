# API Documentation

## Overview

SketchyChat renders client-side; its local Vite host also exposes scoped Chatbus relay and YouTube OAuth endpoints. This document covers the internal module APIs, data types, and external service integrations.

## Types Reference

### Core Data Types

#### `SevenTVPaint`
Sketchy presentation data projected from the normalized v4 Chatbus NamePaint contract.

```typescript
interface SevenTVPaintVisualLayer {
  backgroundImage?: string;
  color?: string;
  opacity: number;
}
interface SevenTVPaint {
  layers: SevenTVPaintVisualLayer[]; // composited bottom-to-top
  filter?: string; // whole-name shadow
}
```

The optional paint is supplied at message admission when available. Missing direct
Twitch paints have a 750 ms lookup window; no late paint patch is applied to an
admitted row. Each layer keeps its own opacity and order. The username retains
its paint, while the paper uses the same layers at contrast-safe overall opacity.
See [7TV name paints](7tv-name-paints.md) for the presentation contract.

#### `ChatMessage`
Represents a single chat message in the overlay.

```typescript
interface ChatMessage {
  id: string;              // Unique message identifier (Twitch ID or random)
  username: string;        // Display name of the sender
  color: string;           // User's chat color (hex)
  content: string;         // Raw message text
  message: string;         // Duplicate of content (legacy)
  parsedContent: ParsedMessage;  // Annotated message nodes
  badges: { [key: string]: string } | null;  // User's badges
  timestamp: number;       // Unix timestamp in milliseconds
  sevenTVPaint?: SevenTVPaint;  // Normalized presentation layers for username and paper fill
  isEmoteOnly?: boolean;   // True if message contains only emotes
  isMod?: boolean;         // True if user is a moderator or broadcaster
  isSub?: boolean;         // True if user is a subscriber
  sessionGen?: number;     // Connection generation for stale-update guard
}
```

#### `ParsedMessage` / `ParsedMessageNode`
Union type representing parsed message segments.

```typescript
type ParsedMessageNode =
  | { type: 'text'; content: string; annotation?: string }
  | { type: 'link'; content: string; href: string; annotation?: string; showArrow?: boolean; color?: string }
  | { type: 'emote'; src: string; alt: string; annotation?: string; id?: string }
  | { type: 'custom-underline'; content: string; color: string; annotation?: string }
  | { type: 'space'; annotation?: string; count?: number };

type ParsedMessage = ParsedMessageNode[];
```

#### `SystemEvent`
Represents alert-worthy Twitch events.

```typescript
interface SystemEvent {
  id: string;
  type: 'sub' | 'resub' | 'subgift' | 'submysterygift' | 'raid' | 'bits' | 'follow' | 'hosted' | 'redeem';
  user: string;
  message: string;
  count?: number;  // Viewer count for raids, bits for cheers, or gift count for mystery subs
  streakMonths?: number; // Total months for resubs
  recipient?: string; // Recipient of a sub gift
  rewardName?: string; // Name of the channel point reward
}
```

#### `TriggerRule`
Custom annotation rules for specific patterns.

```typescript
interface TriggerRule {
  id: string;
  type: 'keyword' | 'user' | 'role' | 'bits' | 'emote';
  pattern: string;
  effect: AnnotationEffect;
  intensity?: number;           // 1-10 scale
  color?: string;               // Custom annotation color
  brackets?: BracketPosition[]; // For bracket type: which sides
  rtl?: boolean;                // Right-to-left animation
  multiline?: boolean;          // Annotate each line separately
}
```

### Animation Types

#### `AnimationPreset` (Entry)
```typescript
type AnimationPreset =
  | 'paper-slide' | 'handwritten' | 'stamp' | 'wobble'
  | 'drop' | 'fold' | 'typewriter' | 'none';
```

#### `ExitAnimation`
```typescript
type ExitAnimation =
  | 'fade' | 'slide' | 'crumple' | 'wipe' | 'float' | 'none';
```

### Theme Types

Sketchy Chat separates two color systems:

- **App theme** — a named palette from `src/theme/themes.ts` (Dracula, Catppuccin, Rosé Pine, and others) with variations and accent colors, applied to the app/editor through CSS custom properties. `src/theme/ThemeProvider.tsx` persists the selection in `myrqyry-theme-config`; `hooks/useComputedTheme.ts` reads the resulting variables.
- **Message seed color** — `getThemeColors(seedColor, options?)` in `utils/colors.ts` derives the message-box fill/stroke/ink palette from `Settings.themeColor` or a user's chat color. Legacy theme names are mapped to seed hex values in `utils/settingsStorage.ts`.

#### `ThemeColors`
Returned by `getThemeColors(seedColor)`:

```typescript
interface ThemeColors {
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  accentColor?: string;
  shadowColor?: string;
  surfaceColor?: string;
  primaryContainer?: string;
  secondaryContainer?: string;
  tertiaryContainer?: string;
  inverseSurface?: string;
  inversePrimary?: string;
}
```

#### `getThemeColors(seedColor: string, options?: ThemeColorOptions): ThemeColors`
Generates a complete message-box color palette from a seed color.

Options:

```typescript
interface ThemeColorOptions {
  useUserColorBoxes?: boolean;
  userAccentColor?: string;
  username?: string;
  isDarkMode?: boolean; // Accepted for compatibility; the palette currently derives light/dark from the seed.
}
```

`ThemeColorOptions` is internal to `utils/colors.ts`; callers pass an object literal with these fields.

### Style Types

#### `SketchPreset`
```typescript
type SketchPreset = 'pencil' | 'crayon' | 'pen' | 'marker' | 'charcoal' | 'chalk' | 'watercolor' | 'custom';
```

#### `FillStyle`
```typescript
type FillStyle = 'hachure' | 'solid' | 'zigzag' | 'cross-hatch' | 'dots' | 'dashed' | 'zigzag-line' | 'random';
```

#### `ChatMode`
```typescript
type ChatMode = 'vertical' | 'horizontal' | 'danmaku' | 'bubble' | 'comic' | 'flow';
```

#### `MessageShape`
```typescript
type MessageShape = 'rectangle' | 'rounded' | 'ellipse' | 'diamond' | 'cloud' | 'arc';
```

#### `DoodleStyle`
```typescript
type DoodleStyle =
  | 'random' | 'hearts' | 'stars' | 'sparkles' | 'arrows' | 'swirls'
  | 'lightning' | 'bubbles' | 'music' | 'clouds' | 'scribbles'
  | 'asterisks' | 'checkmarks' | 'underlines' | 'dividers' | 'none';
```

#### `AnnotationEffect`
```typescript
type AnnotationEffect =
  | 'underline' | 'box' | 'circle' | 'highlight'
  | 'strike-through' | 'crossed-off' | 'bracket' | 'custom-underline';
```

#### `DimensionPreset`
```typescript
type DimensionPreset = 'auto' | 'small' | 'medium' | 'large' | 'custom';
```

### AppSettings

The complete configuration model with 50+ fields:

```typescript
interface AppSettings {
  // Connection
  platform: 'twitch' | 'kick' | 'youtube';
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
  messageSeedOffset: number;     // Per-message variation without losing stable geometry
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
  customStrokeDash: number[];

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
  deleteAnimation: 'mix' | 'scribble' | 'crumple' | 'none';
  boilIntensity: number;
  animationSpeed: number;
  variationIntensity: number;

  // Message seed color (not the app theme)
  themeColor: string;
  alertDoodle: DoodleStyle;

  // Advanced
  triggerRules: TriggerRule[];
  chatMode: ChatMode;

  // Doodle settings
  doodleEnabled: boolean;
  doodleDensity: number;

  // Message styling
  messageTailEnabled: boolean;
  shadowEnabled: boolean;
  shadowIntensity: number;
  messageShape: MessageShape;
  userColorMessageBoxes: boolean;
  sevenTVPaintsEnabled: boolean; // Initial name paint and contrast-safe paper fill
  sketchyEmotes: boolean;
  sketchyBadges: boolean;
  linkImageRoughSettings: boolean; // Use the same Rough ink for emotes, Unicode emoji, and badges
  emoteRoughness: number;
  emoteFillWeight: number;
  badgeFillWeight: number;
  imageVectorStyle: 'classic' | 'noto';
  imageRoughOptions: ImageRoughSettings; // Emote/Unicode Noto controls; badges resolve these when linked
  badgeRoughness: number;
  badgeRoughOptions: ImageRoughSettings;

  // Smart Annotations
  autoHighlightKeywords: boolean;
  autoHighlightUsers: boolean;
  autoHighlightNumbers: boolean;
  autoHighlightEmotes: boolean;
  annotationStyle: AnnotationEffect;

  // Message Dimensions & Layout
  dimensionPreset: DimensionPreset;
  customMessageWidth: number;
  emoteSizeMultiplier: number;
  badgeSizeMultiplier: number;
  textSizeMultiplier: number;
  enableTextWrapping: boolean;
  maxMessageLines: number;
  messageFont: string;
  boilFrequency: number;
  annotationStagger: number;
  forceHighDensity: boolean;

  // Premium
  premiumStyle?: PremiumStyle;
}
```

`ImageRoughSettings` is the vendored Roughifier shape in `vendor/svg-roughifier/src/roughSettings.ts`; `StrokeDashPreset` and `PremiumStyle` are defined alongside `AppSettings` in `types.ts`.

`MessageRenderConfig` is the per-message projection of `AppSettings` handed to `ChatMessageItem`; it is not persisted. See `types.ts` for the current field list.

## Module APIs

### Hooks

#### `useSketchyChat(settings: AppSettings)`
Manages Twitch, Kick, YouTube Live and TikTok LIVE connection lifecycles, native/relay selection, ordered initial paint admission, message ingestion and alert events.

**Returns:**
```typescript
{
  connected: boolean;
  messages: ChatMessage[];
  retiringMessages: ChatMessage[];
  clearMessages: () => void;
  cullOffscreenMessages: (ids: string[]) => void;
  alert: SystemEvent | null;
  setAlert: (alert: SystemEvent | null) => void;
  badges: BadgeMap;
  connectionState: 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
  connectionError: string | null;
  latency: number;
  activeChannel: string | null;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => Promise<void>;
  handleExpire: (id: string) => void;
}
```

#### `useSettingsPersistence(settings: AppSettings)`
Debounced localStorage persistence for settings. The 500ms debounce delay is hardcoded internally.

#### `useKeyboardShortcuts(shortcuts: ShortcutMap, enabled?: boolean)`
Global keyboard shortcut handler.

**Parameters:**
- `shortcuts`: Map of key combinations to handlers (e.g., `'ctrl+k': () => {}`)
- `enabled`: Whether shortcuts are active (default: true)

### Utilities

#### `parseMessage(text, twitchEmotes, thirdPartyEmotes, channelName, triggerRules, autoUsers, autoNumbers, autoKeywords, autoEmotes, baseEffect)`
Parses raw chat text into annotated message nodes.

**Parameters:**
- `text`: Raw message string
- `twitchEmotes`: Twitch emote position map or null
- `thirdPartyEmotes`: BTTV/FFZ/7TV emote map
- `channelName`: Channel name for mention detection
- `triggerRules`: Custom annotation rules
- `autoUsers`: Highlight mentions (default: true)
- `autoNumbers`: Underline numbers (default: true)
- `autoKeywords`: Circle hype words (default: true)
- `autoEmotes`: Annotate emotes (default: true)
- `baseEffect`: Default annotation effect (default: 'highlight')

**Returns:** `ParsedMessageNode[]`

#### `loadEmotes(channel: string, signal?: AbortSignal): Promise<EmoteMap>`
Loads emotes through Chatbus provider discovery, preserving BTTV/FFZ/7TV precedence and candidate metadata for live updates.

#### `loadBadges(channel: string, signal?: AbortSignal): Promise<BadgeMap>`
Loads badges from IVR API (global + channel).

#### `getThemeColors(seedColor: string, options?: ThemeColorOptions): ThemeColors`
Generates a complete color palette from a seed color with optional user color box support.

**Options:**
```typescript
interface ThemeColorOptions {
  useUserColorBoxes?: boolean;
  userAccentColor?: string;
  isDarkMode?: boolean;
}
```

**Returns:**
```typescript
{
  backgroundColor: string;
  strokeColor: string;
  textColor: string;
  accentColor?: string;
  shadowColor?: string;
  surfaceColor?: string;
  primaryContainer?: string;
  secondaryContainer?: string;
  tertiaryContainer?: string;
  inverseSurface?: string;
  inversePrimary?: string;
}
```

#### `exportChatHistory(messages: ChatMessage[], format: 'json' | 'txt' | 'csv')`
Downloads chat history in the specified format.

#### `getSketchyImage(url: string, options?: SketchyImageOptions): Promise<SketchyImageResult>`
Converts an image to a Rough.js-styled result. `SketchyImageResult` contains `dataUrl`, optional still-art boil `frames`, animated `atlas` pages and ordered tile rectangles with `frameDurations`, and `liveSketch` when the original moving asset is retained instead of frozen. For atlas results, `dataUrl` is the first page, not a standalone frame; render the tile through `AtlasArtwork`.

### Animation Utilities

#### GSAP Registered Effects

- `sketchyEntry(targets, config)`: Entry animation with theme awareness
- `sketchyExit(targets, config)`: Exit animation with theme awareness
- `sketchyBoil(targets, config)`: Continuous jitter/boil effect
- `sketchyAlert(targets, config)`: Alert event animation

#### `setupGSAPPerformanceMonitoring(): () => void`
Sets up FPS monitoring with automatic intensity reduction. Returns cleanup function.

#### `customEases`
A named export mapping of 7 custom easing functions used by animation presets:
```typescript
{
  paperSlide: 'back.out(1.4)',
  paperUnfold: 'back.out(1.2)',
  organicFlow: 'sine.inOut',
  paperBounce: 'elastic.out(1.2, 0.45)',
  silk: 'power4.out',
  snap: 'back.out(1.7)',
  wobble: 'elastic.out(1, 0.3)',
}
```

#### `animateSketchyPath(path: SVGPathElement, duration?, ease?): gsap.core.Tween`
Animates an SVG path draw-in effect by tweening `strokeDashoffset` from the path's total length to 0.

## External Service Integrations

### Twitch chat transport
- **Preferred transport**: `@myrqyry/chatbus` Twitch EventSub when `VITE_TWITCH_ACCESS_TOKEN` is configured.
- **Compatibility fallback**: anonymous `tmi.js`, preserving the existing zero-config OBS workflow.
- **Normalized adapter**: `utils/chatbusAdapter.ts` maps Chatbus messages, alerts, and moderation mutations into Sketchy's existing `ChatMessage` / `SystemEvent` model.
- **Live 7TV**: Chatbus resolves the broadcaster Twitch ID and subscribes to 7TV live emote-set/cosmetic changes for both transport modes.

### Kick chat transport
- **Transport**: `@myrqyry/chatbus` `connectKickChat()` with anonymous channel resolution/realtime negotiation.
- **Local relay**: Vite dev/preview advertises a same-origin Chatbus relay; direct browser transport remains the fallback when no relay is available.
- **Input**: saved Kick channel name or `?platform=kick&channel=...`.
- **Isolation**: Twitch-only emote/badge/7TV bootstrap is not run for Kick. Native Kick message fragments/emotes and moderation events come from Chatbus normalization.

### YouTube Live Chat transport
- **Transport**: `@myrqyry/chatbus` `connectYouTubeChat()` using a video ID resolved to the active live chat.
- **Credentials**: local loopback OAuth uses `SKETCHY_YOUTUBE_CLIENT_ID` plus optional `SKETCHY_YOUTUBE_CLIENT_SECRET`; hosted/browser fallback uses `VITE_YOUTUBE_API_KEY`. No token or secret is written to copied OBS URLs or presets.
- **Input**: `?platform=youtube&video=VIDEO_ID`; editor also accepts common YouTube watch/live/youtu.be URLs.
- **History**: initial history is suppressed (`emitInitialHistory:false`) so an OBS source starts with new live activity.
- **Local account lifecycle**: Vite dev/preview exposes loopback-only `/api/oauth/status`, `/start`, `/callback`, `/token`, and `/disconnect`. Chatbus owns OAuth primitives; Sketchy owns one-use state, `0600` token persistence, account UI, and disconnect. Hosted OAuth is not enabled.

### Third-Party Emote APIs
| Provider | Endpoint | Data |
|----------|----------|------|
| IVR.fi | `https://api.ivr.fi/v2/twitch/user?login={channel}` | User ID lookup |
| BTTV Global | `https://api.betterttv.net/3/cached/emotes/global` | Global emotes |
| BTTV Channel | `https://api.betterttv.net/3/cached/users/twitch/{userId}` | Channel emotes |
| FFZ | `https://api.frankerfacez.com/v1/room/id/{userId}` | Channel emotes |
| 7TV | `https://7tv.io/v3/users/twitch/{userId}` | Channel emotes |
| IVR Badges | `https://api.ivr.fi/v2/twitch/badges/global` | Global badges |
| IVR Channel Badges | `https://api.ivr.fi/v2/twitch/badges/channel?login={channel}` | Channel badges |

## Configuration

### Environment Variables
Twitch and Kick work without runtime credentials: Twitch uses anonymous TMI when EventSub is not configured, and Kick uses Chatbus anonymous realtime. To prefer Twitch EventSub, set `VITE_TWITCH_ACCESS_TOKEN` (and optionally `VITE_TWITCH_CLIENT_ID`). YouTube Live can use loopback OAuth (`SKETCHY_YOUTUBE_CLIENT_ID`, plus `SKETCHY_YOUTUBE_CLIENT_SECRET` when required) or the hosted/browser fallback `VITE_YOUTUBE_API_KEY`. Only `VITE_`-prefixed values are client-visible; OAuth client credentials stay in the local Vite host environment and refresh tokens stay in the gitignored `0600` account file.

### Vite Configuration
- Port: 3000
- Host: 0.0.0.0
- Alias: `@` → project root
- Plugins: `@vitejs/plugin-react`, `@tailwindcss/vite` (v4), local Chatbus relay, local YouTube OAuth host, vtracer WASM copy, and Vite PWA.
