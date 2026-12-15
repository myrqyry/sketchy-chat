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
Represents a single chat message in the overlay. Provider-specific fields use the imported Chatbus types; `Badge` and `ChatbusMessage` refer to the vendored package. `DeleteAnimationStyle` is `scribble | crumple`.

```typescript
interface ChatMessage {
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
```

#### `ParsedMessage` / `ParsedMessageNode`
Union type representing parsed message segments. `EmoteLayer` has `src: string` and `alt: string`.

```typescript
type ParsedMessageNode =
  | { type: 'text'; content: string; annotation?: string }
  | { type: 'link'; content: string; href: string; annotation?: string; showArrow?: boolean; color?: string }
  | { type: 'emote'; src: string; alt: string; annotation?: string; id?: string; isUnicodeEmoji?: boolean; isLocalSticker?: boolean; overlays?: EmoteLayer[]; modifiers?: string[]; modifier?: 'hidden'; ffzEffects?: number; provider?: 'bttv'; bttvEffects?: number; noGapBefore?: boolean; noGapAfter?: boolean }
  | { type: 'custom-underline'; content: string; color: string; annotation?: string }
  | { type: 'space'; annotation?: string; count?: number };

type ParsedMessage = ParsedMessageNode[];
```

#### `SystemEvent`
Represents an alert-worthy normalized chat occurrence. Transport support determines which events are delivered.

```typescript
interface SystemEvent {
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
```

#### `TriggerRule`
Custom annotation rules for specific patterns.

```typescript
interface TriggerRule {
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
```

### Animation Types

#### `AnimationPreset` (Entry)
```typescript
type AnimationPreset =
  | 'paper-slide' // Loose paper/card slides into place
  | 'handwritten' // Hand-drawn content reveal
  | 'stamp'       // Rubber-stamp-like settle
  | 'wobble'      // Restrained hand-settle wobble
  | 'drop'        // Loose note drops into place
  | 'fold'        // Paper unfolds from its top edge
  | 'typewriter'  // Fragment-by-fragment text reveal
  | 'none';       // No animation
```

#### `ExitAnimation`
```typescript
type ExitAnimation =
  | 'fade'        // Soft paper fade/drift
  | 'slide'       // Paper slides away
  | 'crumple'     // Paper crumple collapse
  | 'wipe'        // Erase/wipe across the paper
  | 'float'       // Loose paper drifts away
  | 'none';       // Just disappear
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
type SketchPreset =
  | 'pencil'      // Light, clean lines
  | 'crayon'      // Rough, colorful
  | 'pen'         // Bold, confident strokes
  | 'marker'      // Wide, solid fills
  | 'charcoal'    // Dark, smudgy
  | 'chalk'       // Light strokes on dark
  | 'watercolor'  // Soft, flowing
  | 'custom';     // User-defined
```

#### `FillStyle`
```typescript
type FillStyle =
  | 'hachure'
  | 'solid'
  | 'zigzag'
  | 'cross-hatch'
  | 'dots'
  | 'dashed'
  | 'zigzag-line'
  | 'random';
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
```

#### `AnnotationEffect`
```typescript
type AnnotationEffect =
  | 'underline'       // Sketchy underline
  | 'box'             // Box around element
  | 'circle'          // Circle around element
  | 'highlight'       // Highlighter effect
  | 'strike-through'  // Horizontal line through
  | 'crossed-off'     // X mark through element
  | 'bracket'         // Brackets around element
  | 'custom-underline';
```

#### `DimensionPreset`
```typescript
type DimensionPreset = 'auto' | 'small' | 'medium' | 'large' | 'custom';
```

### AppSettings

Source and rendering selectors:

```typescript
type ChatSourcePlatform = 'twitch' | 'kick' | 'youtube' | 'tiktok';
type PrintMaterial = 'sketch' | 'risograph' | 'linocut' | 'cyanotype' | 'xerox' | 'collage';
type DeleteAnimation = 'mix' | 'scribble' | 'crumple' | 'none';
```

Default source: Twitch; backend preference: Auto. Display defaults are 15 active messages, 20,000 ms expiry, 16 px spacing, opacity 1 and no exit-edge fade. Sketchy emotes and badges are off by default; 7TV paints and long-emote optimization are enabled, with a 60-frame threshold. The editor exposes only applicable controls; serialized compatibility fields are not a guarantee of implemented premium effects.

The persisted configuration model is defined in [types.ts](../types.ts). Defaults are declared in [DEFAULT_SETTINGS](../components/SettingsPanel/constants.ts); settings storage merges known typed fields with defaults; portable style and preset codecs apply their own validation.

```typescript
interface AppSettings {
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
```

`ImageRoughSettings` is the vendored Roughifier shape in `vendor/svg-roughifier/src/roughSettings.ts`; `StrokeDashPreset` and `PremiumStyle` are defined alongside `AppSettings` in `types.ts`.

`MessageRenderConfig` is the per-message projection of `AppSettings` handed to `ChatMessageItem`; it is not persisted. See `types.ts` for the current field list.

## Module APIs

### Hooks

#### `useSketchyChat(settings: AppSettings)`
Manages Twitch, Kick, YouTube Live and TikTok LIVE connection lifecycles, native/relay selection, ordered initial paint admission, message ingestion and alert events. `LargeEmoteRequest` contains the originating `ChatMessage` and its parsed emote node; `markLargeEmoteReady(id)` begins the six-second display period when artwork is ready.

**Returns (public hook shape):**
```typescript
type UseSketchyChatResult = {
  connected: boolean;
  largeEmote: LargeEmoteRequest | null;
  markLargeEmoteReady: (id: string) => void;
  messages: ChatMessage[];
  retiringMessages: ChatMessage[];
  clearMessages: () => void;
  cullOffscreenMessages: (ids: string[]) => void;
  alert: SystemEvent | null;
  setAlert: React.Dispatch<React.SetStateAction<SystemEvent | null>>;
  badges: BadgeMap;
  connectionState: 'idle' | 'connecting' | 'connected' | 'error' | 'disconnected';
  connectionError: string | null;
  latency: number;
  activeChannel: string | null;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => Promise<void>;
  handleExpire: (id: string) => void;
};
```

#### `useSettingsPersistence(settings: AppSettings, enabled = true)`
Debounced, versioned localStorage persistence for settings (500 ms). The enabled flag disables persistence for portable style links. The hook flushes pending saves on beforeunload and document visibility changes.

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
Derives a message palette; see [Theme Types](#theme-types) for the full options and result.

#### `exportChatHistory(messages: ChatMessage[], format: 'json' | 'txt' | 'csv')`
Downloads chat history in the specified format.

#### `getSketchyImage(url: string, options?: SketchyImageOptions): Promise<SketchyImageResult>`
Converts an image to a Rough.js-styled result. `SketchyImageResult` contains `dataUrl`, optional still-art boil `frames`, animated `atlas` pages and ordered tile rectangles with millisecond `frameDurations`, and `liveSketch` when the original moving asset is retained instead of frozen. For atlas results, `dataUrl` is the first page, not a standalone frame; render the tile through `AtlasArtwork`. The optional `width` and `height` describe display dimensions. `sizeFit` is `contain` (default) or `height`; the latter preserves wide emote proportions within the 512 px budget. See [architecture](ARCHITECTURE.md#artwork-pipeline).

```typescript
interface SketchyImageOptions {
  roughness?: number;
  fillWeight?: number;
  outlineRegions?: boolean;
  bowing?: number;
  stroke?: string;
  background?: string;
  size?: number;
  sizeFit?: ImageSizeFit;
  strokeWidth?: number;
  boilFrames?: number;
  optimizeLongEmotes?: boolean;
  emoteFrameThreshold?: number;
  boilStrength?: number;
  vectorStyle?: 'classic' | 'noto';
  roughOptions?: Partial<ImageRoughSettings>;
}
```

### Animation Utilities

#### GSAP Registered Effects

- `sketchyEntry(targets, config)`: Entry animation with theme awareness
- `sketchyExit(targets, config)`: Exit animation with theme awareness
- `sketchyBoil(targets, config)`: Continuous jitter/boil effect
- `sketchyAlert(targets, config)`: Alert event animation

#### `setupGSAPPerformanceMonitoring(): () => void`
Samples FPS for the scoped decorative-motion budget. Returns a cleanup function. Entry/exit effects and the global clock are not throttled.

#### `customEases`
A named export mapping of seven custom easing strings used by animation presets:
```typescript
const customEases = {
  paperSlide: 'back.out(1.4)',
  paperUnfold: 'back.out(1.2)',
  organicFlow: 'sine.inOut',
  paperBounce: 'elastic.out(1.2, 0.45)',
  silk: 'power4.out',
  snap: 'back.out(1.7)',
  wobble: 'elastic.out(1, 0.3)',
};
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
- **Transport**: Chatbus Node relay or `createBrowserChatSource().connect()` with anonymous channel resolution/realtime negotiation.
- **Local relay**: Vite dev/preview advertises a same-origin Chatbus relay; direct browser transport remains the fallback when no relay is available.
- **Input**: saved Kick channel name or `?platform=kick&channel=...`.
- **Isolation**: Twitch-only emote/badge/7TV bootstrap is not run for Kick. Native Kick message fragments/emotes and moderation events come from Chatbus normalization.

### YouTube Live Chat transport
- **Transport**: `@myrqyry/chatbus` `connectYouTubeChat()` using a video ID resolved to the active live chat.
- **Credentials**: a configured `VITE_YOUTUBE_API_KEY` takes precedence over local OAuth. Local loopback OAuth uses `SKETCHY_YOUTUBE_CLIENT_ID` plus optional `SKETCHY_YOUTUBE_CLIENT_SECRET`; hosted/browser fallback uses `VITE_YOUTUBE_API_KEY`. No token or secret is written to copied OBS URLs or presets.
- **Input**: `?platform=youtube&video=VIDEO_ID`; editor also accepts common YouTube watch/live/shorts/youtu.be URLs.
- **History**: initial history is suppressed (`emitInitialHistory:false`) so an OBS source starts with new live activity.
- **Local account lifecycle**: Vite dev/preview exposes the loopback-only OAuth routes below. Chatbus owns OAuth primitives; Sketchy owns one-use state, `0600` token persistence, account UI, and disconnect. Hosted OAuth is not enabled.

| Method and path | Parameters | Successful response |
|---|---|---|
| `GET /api/oauth/status` | None | 200, local mode and account availability |
| `POST /api/oauth/start` | JSON `provider: "youtube"`, optional `returnTo` | 200, authorization URL |
| `GET /api/oauth/callback` | OAuth `state` and `code` (or provider error) | 303 redirect to editor |
| `GET /api/oauth/token?provider=youtube` | Provider query | 200, current access token; 401 if not signed in |
| `POST /api/oauth/disconnect` | JSON `provider: "youtube"` | 200, account connection status |

The host rejects non-loopback requests (404) and cross-origin POSTs (403).
Unsupported provider values return 400; unsupported methods/routes under the OAuth prefix return 405; handler failures return 500. Provider-reported callback errors or unknown state redirect to the editor with `oauth=failed`.

### Local public YouTube and TikTok LIVE

Without a YouTube API key or local OAuth access token, the local relay accepts an exact 11-character video ID and selects the Chatbus InnerTube reader. TikTok uses the local Node connector with a validated username (including dots) or LIVE URL; the creator must be live. Static Pages does not probe the local relay. An authorized Chatterino feed is an independent source option for either platform.

### Local relay and Chatterino

The loopback-only `GET /api/chatbus/status` returns `available`, `mode: "local"`, `protocol: 1`, `platforms`, and an optional `streamerbotRoom` containing platform and target. The status is a capability advertisement, not upstream health. The endpoint returns 404 outside the permitted loopback boundary and 405 for non-GET methods on an available host. Same-origin WebSocket upgrades at `/api/chatbus/live` use the shared Chatbus protocol and a canonical-room pool.

The backend preference is `auto`, `chatbus`, or `chatterino`. Auto prefers an authorized native feed except for an exact configured Streamer.bot room. Native-only fails closed; Direct Chatbus skips discovery. Native discovery is restricted to `https://myrqyry.github.io`, `http://localhost:5219`, and `http://127.0.0.1:5219`; the loopback discovery endpoint is `http://127.0.0.1:5220/discover`. Grants stay in memory. Only scoped live supported messages and moderation reach the renderer; replay, state snapshots and identity updates are not projected. See [README connection setup](../README.md#chatterino-native-feed).

### Third-Party Emote APIs
| Provider | Endpoint | Data |
|----------|----------|------|
| IVR.fi | `https://api.ivr.fi/v2/twitch/user?login={channel}` | User ID lookup |
| BTTV Global | `https://api.betterttv.net/3/cached/emotes/global` | Global emotes |
| BTTV Channel | `https://api.betterttv.net/3/cached/users/twitch/{userId}` | Channel emotes |
| FFZ Global | `https://api.frankerfacez.com/v1/set/global` | Global emotes |
| FFZ Channel | `https://api.frankerfacez.com/v1/room/{channelName}` | Channel emotes |
| 7TV Global | `https://7tv.io/v3/emote-sets/global` | Global emotes |
| 7TV | `https://7tv.io/v3/users/twitch/{userId}` | Channel emotes |
| 7TV Emote Set | `https://7tv.io/v3/emote-sets/{emoteSetId}` | Channel set contents |
| IVR Badges | `https://api.ivr.fi/v2/twitch/badges/global` | Global badges |
| IVR Channel Badges | `https://api.ivr.fi/v2/twitch/badges/channel?login={channel}` | Channel badges |

## Configuration

### Environment Variables
Twitch and Kick work without runtime credentials: Twitch uses anonymous TMI when EventSub is not configured, and Kick uses Chatbus anonymous realtime. To prefer Twitch EventSub, set `VITE_TWITCH_ACCESS_TOKEN` (and optionally `VITE_TWITCH_CLIENT_ID`). YouTube Live can use loopback OAuth (`SKETCHY_YOUTUBE_CLIENT_ID`, plus `SKETCHY_YOUTUBE_CLIENT_SECRET` when required) or the hosted/browser fallback `VITE_YOUTUBE_API_KEY`. User-supplied `VITE_`-prefixed environment values enter the browser bundle; OAuth client credentials stay in the local Vite host environment and refresh tokens stay in the gitignored `0600` account file.

`SKETCHY_STREAMERBOT_CONFIG` is an optional server-only JSON configuration. See [Streamer.bot setup](../README.md#optional-local-streamerbot-source) for fields and validation. The browser cannot select arbitrary upstream endpoints or send host credentials. The pinned TikTok SDK also accepts optional host-process `SIGN_API_KEY` and `SIGN_API_URL` (default `https://api.eulerstream.com`); these must be set in the process environment before the SDK initializes, not copied into browser configuration.

### URL parameters

| Parameter | Accepted value / behavior |
|---|---|
| `platform` | `twitch`, `kick`, `youtube`, `tiktok` |
| `chatProvider` | `auto`, `chatbus`, `chatterino` |
| `channel` | Twitch/Kick name is sanitized to lowercase letters, digits and underscores (25 characters); explicit TikTok uses Chatbus normalization |
| `video` | YouTube ID (6–64 letters, digits, underscore or hyphen) or supported watch/live/shorts/youtu.be URL; native/public relay requires exactly 11 characters |
| `theme` | Six-digit hex (encode the leading #) or a sanitized legacy name |
| `settings`, `stats`, `debug` | A present value is true unless it equals `false` case-insensitively; settings toggles the editor, stats enables diagnostics, debug displays the debug background |
| `#style=...` | Base64url versioned appearance snapshot, maximum 8192 encoded characters |

Absent parameters retain saved values. Explicit platform wins; otherwise a video selects YouTube and a channel selects Twitch. The style snapshot excludes source selection, local stickers, trigger rules, premium effects and credentials; source and backend are separate query parameters. Versioned JSON presets include validated appearance, rules, stickers and premium data (2 MiB limit), but retain the receiving source. Source: [urlParameters.ts](../utils/urlParameters.ts), [portableStyle.ts](../utils/portableStyle.ts), [portablePreset.ts](../utils/portablePreset.ts).

### Vite Configuration
- Port: 3000
- Host: 0.0.0.0 (local OAuth and relay enforce loopback separately)
- Strict port: enabled; normal base `/`, Pages base `/sketchy-chat/`
- Alias: `@` → project root
- Plugins: `@vitejs/plugin-react`, `@tailwindcss/vite` (v4), local Chatbus relay, local YouTube OAuth host, vtracer WASM copy, and Vite PWA.
