# Architecture Documentation

## System Overview

SketchyChat is a browser-based Twitch, Kick, YouTube Live and TikTok LIVE chat overlay that transforms standard chat messages into hand-drawn, animated visual elements. Rendering and chat presentation stay client-side. Local Vite dev/preview additionally provides a loopback-only Chatbus relay and YouTube OAuth host; hosted OAuth remains disabled. Authorized Chatterino feeds can provide normalized events directly.

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Framework | React 19 + TypeScript | Component architecture and type safety |
| Build / local host | Vite 6 | Build/dev/preview plus loopback-only Chatbus relay and YouTube OAuth routes |
| Rendering | Rough.js 4.6 | Hand-drawn SVG/Canvas rendering |
| Animation | GSAP 3.12 | Timeline-based animations with 8 entry/6 exit presets |
| Annotations | rough-notation 0.5 | Sketchy text annotations |
| Chat | Chatbus + tmi.js Twitch fallback | Normalized Twitch, Kick, YouTube Live and TikTok events; anonymous Twitch compatibility |
| State | Zustand 5 | Global settings store; a persistence hook writes localStorage |
| Styling | Tailwind CSS 4 (via Vite plugin) + project CSS | Utility classes, base variables, settings/sketch overrides, and theme palettes |
| UI Components | SketchyUI + SketchyCard (components/) | Sketchy form controls and rough-drawn cards |

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        index.tsx                             │
│                   (React Mount Point)                        │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                         App.tsx                              │
│                    (Orchestration Layer)                     │
│                                                              │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ SettingsPanel│  │ AlertDisplay │  │ConnectionStatus  │   │
│  └──────┬──────┘  └──────────────┘  └──────────────────┘   │
│         │                                                   │
│  ┌──────▼──────────────────────────────────────────────┐   │
│  │              Message List (chatMode)                 │   │
│  │  ┌─────────────────────────────────────────────┐    │   │
│  │  │           ChatMessageItem × N                │    │   │
│  │  │  ┌─────────────┐  ┌──────────────────────┐  │    │   │
│  │  │  │ ScribbleBox  │  │  ParsedMessage Nodes │  │    │   │
│  │  │  │ (Rough.js)   │  │  (text/emote/space)  │  │    │   │
│  │  │  └─────────────┘  └──────────────────────┘  │    │   │
│  │  └─────────────────────────────────────────────┘    │   │
│  └─────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                      Hooks Layer                             │
│                                                              │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │ useSketchyChat   │  │useSettingsPersistence│            │
│  │(transport +     │  │ (localStorage)  │                 │
│  │ Twitch assets)  │  │                 │                 │
│  └──────────────────┘  └──────────────────┘                │
│                                                              │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │useKeyboardShortcuts│ │  useComputedTheme │                │
│  │ (global hotkeys) │  │ (CSS vars theme)  │                │
│  └──────────────────┘  └──────────────────┘                │
│                                                              │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │useSketchyImages  │  │useOffscreenMessage│                │
│  │ (SVG conversion) │  │Cleanup (eviction) │                │
│  └──────────────────┘  └──────────────────┘                │
│                                                              │
│  ┌──────────────────┐  ┌──────────────────┐                │
│  │   useSyncRef     │  │messageLifecycle   │                │
│  │ (stale closure   │  │(message retirement│                │
│  │  prevention)     │  │ and deletion)     │                │
│  └──────────────────┘  └──────────────────┘                │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                     Utilities Layer                          │
│                                                              │
│  ┌────────────┐ ┌──────────┐ ┌───────────┐ ┌────────────┐  │
│  │ animations │ │  colors  │ │chatParser │ │emoteLoader │  │
│  │  (GSAP)    │ │(theming) │ │ (parsing) │ │ (BTTV/FFZ) │  │
│  └────────────┘ └──────────┘ └───────────┘ └────────────┘  │
│                                                              │
│  ┌────────────┐ ┌──────────┐ ┌───────────┐ ┌────────────┐  │
│  │badgeLoader │ │colorCache│ │  debounce  │ │ exportChat │  │
│  │ (IVR API)  │ │ (memoize)│ │(throttle)  │ │(JSON/CSV)  │  │
│  └────────────┘ └──────────┘ └───────────┘ └────────────┘  │
│                                                              │
│  ┌────────────┐ ┌──────────────┐ ┌───────────┐ ┌─────────┐ │
│  │sketchyImage│ │sketchyConvert│ │rasterToSVG│ │    7TV   │ │
│  │(SVG rough) │ │(vtracer+Rough│ │(vtracer-  │ │ (paints) │ │
│  │            │ │ vectorize)   │ │  wasm)    │ │         │ │
│  └────────────┘ └──────────────┘ └───────────┘ └─────────┘ │
│                                                              │
│  ┌────────────┐ ┌──────────────┐ ┌───────────┐ ┌─────────┐ │
│  │settingsStor│ │urlParameters │ │premiumEff.│ │seededRnd│ │
│  │(localStorage│ │(URL ?param=) │ │(glow/parti│ │(FNV-1a) │ │
│  │ migration) │ │              │ │cles)      │ │         │ │
│  └────────────┘ └──────────────┘ └───────────┘ └─────────┘ │
│                                                              │
│  ┌────────────┐                                              │
│  │ opfsStorage│                                              │
│  │ (OPFS cache│                                              │
│  └────────────┘                                              │
└─────────────────────────────────────────────────────────────┘
```

### Artwork pipeline

Native SVG artwork and raster-traced geometry enter `imageInkRenderer.ts`,
which applies the selected Classic or Noto brush using the shared Rough.js
SVG roughifier. Source colors, shapes and transforms are geometry. Raster display dimensions
and trace resolution are separate: preserve native detail toward 96px on the
long edge, target a minimum 48px short edge and cap trace
dimensions at 512px. Animation decoding avoids premature thumbnail reduction.
For traces no larger than 128px on either axis, missing/sparse geometry or
missing significant source pigments can trigger Rustorizer recovery. A valid
candidate must improve pigment coverage (or meet the sparse-trace fallback
rule); more paths alone do not establish better fidelity. Recovered broad
regions precede small accents so rough hatching does not cover them. VTracer's
layer order is unchanged. Interior contour extraction remains shared.
There are no image underlays, shape-count style switches, or animated-only
brushes. Brush lengths are normalized to source coordinate scale. Badge
outline policy remains independent of its color-region fill style.

GIF/WebP decoding retains each composed source frame and its delay within
input safety bounds (2 MiB, 512px, 4,096 frames). Explicit long-emote optimization (default on, threshold 60) retains even-indexed source frames, combining the next source delay without changing the loop duration. All frames are composed for disposal correctness; only retained frames are traced. Badges retain full source motion. Ink boil eligibility uses the original retained delay, not the merged dwell. Both the threshold and disabled/full mode participate in cache identity. A pull-based stream decodes bounded batches of four composed source frames,
with exact RGBA-byte deduplication and source-ordered output. Source frames
are immutable pixel snapshots, not PNG data URLs. Browser canvas interpolation
is shared by ordinary images and decoded snapshots, without a source PNG round trip. Two shared workers run
VTracer and interior contour extraction without changing geometry. Rustorizer
recovery queues instead of dropping detail under batch contention. The shared
SVG roughifier reuses its sanitized DOM; the browser handles accelerated canvas
rasterization where available and asynchronous lossless PNG encoding. This is
not a WebGPU compute tracer. A restarted GIF decoder discards the incomplete
atlas prefix. The page builder rasterizes each drawing at its own origin
at 2x resolution, then copies into a shared canvas with two-pixel transparent
gutters. It encodes one lossless PNG per bounded page (up to 32 unique
drawings, 2048px per side, bounded accumulated SVG markup). Origin-local rendering avoids the antialias rounding differences of a translated composite SVG and retains exact sampled pixels. Atlas tiles refer to
page index and pixel rectangle; repeated drawings reuse coordinates.
`AtlasArtwork` advances the clipped nested SVG viewport without replacing
texture URLs, including animated badges and independent overlay layers. Playback starts after the full loop is ready; the scribble remains
visible until conversion settles, not just for a fixed presentation timeout. Optional ink boil on held
frames preserves each source dwell time, regardless of animation length.
Extensionless CDN assets are identified by content, including Kick's binary
GIF signature. Both local Vite and hosted rendering use the same restricted
emote proxy on CORS failure. Failed conversion explicitly retains native
playback, with no substitute live filter or persistent cache entry.
The render hook publishes each result independently and debounces only
artwork-setting changes.

Artwork uses cache version 23. The versioned render identity prevents incompatible cached geometry from being reused, coalesces concurrent duplicate requests and shares
results across message instances. Cold conversions use a four-active,
48-waiting FIFO; excess requests temporarily display the source. Completed
memory entries use a 500-entry / estimated 32 MiB weighted LRU. OPFS stores
regenerable results with lossless gzip when beneficial and periodically prunes
above 64 MiB toward 48 MiB. Those are cache policy limits, not total process
memory or an origin-wide storage quota. Both tracing engines and the editor
sample assets are bundled locally; live provider connectivity is separate.

## Data Flow

### Message Ingestion Pipeline

```
Normalized Chatbus events / authorized Chatterino feed
        OR anonymous Twitch TMI (shared IRC normalization)
    │
    ▼
useSketchyChat hook
    │
    ├── Choose one source: native, configured local relay or provider transport
    ├── Retain normalized provider fragments, identity, roles and replies
    ├── Project through chatbusAdapter (legacy TMI fallback builds a message)
    ├── Apply parsing and annotation settings
    ├── Route large-emote commands independently
    │
    ▼
Ordered paint admission (missing direct Twitch cosmetics; 750 ms bound)
    │
    ├── Moderation / clear / session teardown cancel pending rows
    ├── On timeout admit ordinary paper; late paint does not patch that row
    ├── Badge enrichment remains independent
    │
    ▼
ChatMessage → Message lifecycle → ChatMessageItem
    │
    ├── PaintedUsername: provider paint layers
    ├── BubblePaintSurface / tail: contrast-safe layered paper fill
    └── Rough.js texture, ordinary outline and independent entry/boil motion
```

### Settings Persistence Flow

```
User changes setting in SettingsPanel
    │
    ▼
setSettings() updates Zustand store (stores/settingsStore.ts)
    │
    ▼
useSettingsPersistence hook (receives settings from App)
    │
    ├── Debounce (500ms default)
    ├── JSON.stringify(settings)
    │
    ▼
saveSettings(settings) → localStorage ('scribble-settings-v2', versioned JSON)
```

The named app theme is persisted separately by `src/theme/ThemeProvider.tsx` under `myrqyry-theme-config`; it is not part of `AppSettings`.

### Animation Pipeline

```
ChatMessageItem mounts
    │
    ├── Get theme animation config (duration, easing, wobble)
    ├── Apply entry animation preset (8 options)
    │
    ▼
GSAP timeline plays
    │
    ├── sketchyEntry effect (entry)
    ├── sketchyBoil effect (continuous jitter)
    │
    ▼
On hideAfter timeout:
    │
    ├── sketchyExit effect (exit, 6 options)
    │
    ▼
Element removed from DOM
```

## Component Hierarchy

```
App (React.FC)
├── ErrorBoundary
├── PerformanceStats (debug mode via ?stats=true)
├── SettingsPanel (when settingsOpen)
│   ├── Tab/form controls (SketchyUI, SketchyCard)
│   ├── PresetManager
│   └── SketchyButton (multiple)
├── AlertDisplay
├── ConnectionStatus (when connected)
├── SketchyButton (settings toggle, when connected)
└── Message Stack
    └── ChatMessageItem × N
        ├── ScribbleBox (Rough.js container)
        │   ├── Username (annotated)
        │   ├── Badges
        │   └── Message Content
        │       ├── Text nodes (with annotations)
        │       ├── Emote images
        │       └── Custom underlines
        └── Animation effects (GSAP)
```

## Key Design Decisions

### 1. Theme-Aware Animations
Animation config is binary — determined by whether the seed color is dark or light. The `ThemeAnimationConfig.style` type defines 5 possible styles (`paper`, `electric`, `digital`, `dramatic`, `organic`) but the current implementation maps through only two groups:
- **Light seed colors** → `paper` style — gentle, organic movements with wobble
- **Dark seed colors** → `dramatic` style — bold, shadowy movements

### 2. Resilient API Loading
All network operations (emotes, badges) are wrapped in try/catch with graceful degradation. Partial success is preferred over hard failure.

### 3. Settings Persistence Strategy
Settings are debounced (500ms) before writing to localStorage to avoid excessive writes during rapid UI changes.

### 4. Performance Monitoring
`App.tsx` initializes GSAP FPS monitoring via `setupGSAPPerformanceMonitoring()` from `utils/animations.ts`, which samples FPS for the scoped decorative-motion budget. Entry, exit and the global animation clock remain independent.

### 5. Shared Chatbus Boundary
Chatbus owns normalized provider transport and identity metadata. Auto prefers an authorized Chatterino feed unless an exact Streamer.bot room is configured; native-only fails closed, and Direct Chatbus skips discovery. Local Vite dev/preview supports shared same-origin Kick, public YouTube and TikTok rooms. Kick has a browser connector fallback; YouTube prefers a configured API key, then local OAuth, then the public local reader. TikTok direct access requires the local host. The relay pools canonical rooms, enforces loopback and same-origin upgrades, and releases the upstream when its final subscriber leaves. Anonymous TMI remains a Twitch compatibility fallback. Native/provider live availability and OBS CEF qualification are separate from controlled browser tests.

### 6. Local OAuth Ownership
Chatbus provides transport-neutral OAuth primitives (`beginOAuth`, `exchangeOAuthCode`, `refreshOAuthToken`). Sketchy owns the host lifecycle around those primitives: one-use callback state, loopback-only routes, restricted `.oauth-accounts.json` persistence, sign-in/sign-out UI, and supplying only the current access token to `connectYouTubeChat()`. Refresh tokens never enter React state, localStorage, presets, or OBS URLs. Vite dev/preview owns this local HTTP boundary; the hosted Vercel build intentionally does not expose account/session OAuth. `strictPort` keeps the registered loopback callback stable.

### Shared Kick relay verification — 2026-11-17

The final c3c6558 Chatbus snapshot passed a real production-preview Chromium connection to a public live Kick channel using fresh settings: one same-origin relay, confirmed upstream subscriptions, seven live messages and 20 replay messages, zero direct provider sockets, page errors or CSP violations. All 407 tests, typecheck and build passed. Changed-file lint had zero errors; whole-project lint retains 18 unrelated existing errors, including existing server-test configuration and legacy rules. Hosted direct browser connectivity and OBS rendering were not qualified.

### Artwork qualification — 2026-12-07

The production settings sample was verified in OBS Studio 32.2.0 / obs-browser 2.26.9 / CEF 127 on Linux. All four sample assets converted and animated playback advanced. An isolated Xvfb session with software OpenGL and browser hardware acceleration disabled produced a visible browser-source screenshot. The initial accelerated run in that virtual display produced transparent output despite successful DOM rendering. This is not a general hardware acceleration recommendation; the normal desktop profile was not changed. Live provider transport and transparent live-overlay output in OBS remain unqualified.

A subsequent isolated OBS run used the production preview host's actual Kick relay with settings hidden. It rendered 20 provider messages and four converted SVG images at peak. The root, body and chat screen backgrounds were transparent; the browser-source screenshot contained both fully transparent and opaque pixels. No settings panel or sample message appeared. Initial history was not separated from new arrivals, so this verifies provider-connected rendering rather than a sustained live-message benchmark. Normal GPU-accelerated OBS and other providers remain outside this qualification.
