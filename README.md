# Sketchy Chat

**A hand-drawn chat overlay for Twitch, Kick, YouTube Live and TikTok LIVE.**

Give your stream a chat box that looks like it came out of a sketchbook:
imperfect ink lines, doodles, animated lettering and hand-drawn emotes instead
of another generic chat widget.

[Open Sketchy Chat on GitHub Pages](https://myrqyry.github.io/sketchy-chat/?settings=true) ·
[Alternative Vercel host](https://sketchy-chat.vercel.app/?settings=true) ·
[Report an issue](https://github.com/myrqyry/sketchy-chat/issues)

> **Public beta (v0.3.1).** The browser overlay is available. Provider
> connections and embedded OBS browser behavior may vary; feedback is welcome.

![Sketchy Chat settings and synthetic chat preview](docs/images/settings-preview.png)

## Start streaming

1. Open the hosted app and select your platform in **Basic → Channel Connection**.
2. Enter a Twitch, Kick or TikTok channel, or a YouTube Live video URL.
3. Customize the layout, colors, ink, animations and annotations in settings.
4. Apply your settings and use **Copy OBS URL**. Add that URL as a Browser Source
   in OBS, set its dimensions and position it in your scene.
5. Connect to chat and check the overlay before going live. Appearance settings travel with the copied URL; local-only assets and rules
   remain in the browser profile.

Twitch and Kick can connect without a login. Direct hosted YouTube Live requires a restricted YouTube Data API key configured by the deployment operator. An authorized Chatterino feed is an alternative; local YouTube OAuth and a public local YouTube reader are also supported. TikTok requires the local host or an authorized Chatterino feed. No paid relay or external AI inference is
required by the artwork renderer.

## What makes it different

- **Hand-drawn chat:** six layouts (Vertical, Horizontal, Flow, Danmaku, Bubble,
  Comic), seven sketch presets, expressive shapes, speech tails and themes.
- **Painted paper:** 7TV name paints color the paper fill and speech tail with ordered gradient/image layers at contrast-safe opacity. The ordinary hand-drawn outline keeps its user-color accent. Missing direct Twitch paints resolve before entry, with a 750 ms bound and no late repaint.
- **Animated ink:** paper-inspired entrances and exits, frame-cycled ink boil,
  smart highlights, underlines, and custom keyword/user/emote trigger rules.
- **Sketchy emotes and badges:** independent vector ink controls, Noto-style
  drawing, animated GIF/WebP artwork, and layered zero-width emotes.
- **Third-party emotes:** BTTV, FFZ and 7TV, including live 7TV updates and paints.
- **Local customization:** [local stickers](docs/LOCAL_STICKERS.md),
  [SVG Lab](docs/SVG_ROUGH_LAB.md), saved presets and chat history export.

### Provider connections and cosmetics

Normalized provider metadata includes Twitch replies, first-chat and reward indicators, native GIFs, personal 7TV emotes, Chatterino badges, Kick and YouTube role labels, and provider-supplied name paints. Incomplete Twitch emote catalogs retry independently of chat connections.

Public YouTube chat can use the local Node reader without API credentials; A configured API key takes precedence over local OAuth, and both take precedence over the public reader. TikTok LIVE uses the local Node host with the pinned connector, or the authorized Chatterino bridge. Availability depends on the upstream provider and TikTok signing configuration. Controlled browser fixtures cover these readers; live-provider qualification is separate. Local sources for the same room share an upstream connection; separate rooms remain isolated.

### Chatterino native feed


Basic → Channel Connection offers Auto (default), Direct Chatbus, and Chatterino only. Auto prioritizes an exact configured Streamer.bot room, otherwise prefers the read-only native feed when Chatterino authorizes the exact selected channel. It closes a failed SSE stream before connecting through the normal provider route. Native-only reports failure instead. Direct Chatbus skips discovery. Copy OBS URL includes the preference, never the native access grant. Connection controls follow the chosen backend: Chatterino-only hides direct provider setup, an exact Streamer.bot room hides unused setup, and Auto keeps applicable fallback settings. Switching back restores the saved configuration.

In Chatterino12, enable the local overlay stream and automatic discovery for explicitly shared channels. The existing bridge permits the Pages origin and local port 5219 only, with discovery on loopback port 5220. Sketchy's default local port 3000 uses direct connections in Auto; do not spoof origins or proxy the grants. To test locally on the approved origin, start Sketchy with `pnpm dev --host 127.0.0.1 --port 5219` only when that port is free. The browser may require local network permission. YouTube native discovery currently accepts exact video IDs, not channel handles.

The native adapter accepts scoped live normalized messages and supported moderation events; native replay, audience/state snapshots and live identity updates are not projected. An SSE connection indicates bridge connectivity, not confirmed upstream provider health. `pnpm test:native-feed` exercises a real Chromium overlay with isolated discovery/SSE and local relay fixtures; it does not contact the running native service.

### Portable appearance and presets

**Copy OBS URL** also includes a versioned, size-bounded style snapshot in the URL fragment. Layout, typography, colors, message ink, emote/badge ink and animation settings travel with the link, including values that match the defaults. Paste into a separate browser profile or OBS without repeating these controls. Local stickers, custom trigger rules, premium effects, editor theme and credentials are not included. The snapshot is source-specific and does not overwrite the receiving browser profile; copy the URL again after editing the appearance. Links without a style fragment continue to use the receiving profile. Malformed or unsupported snapshots are ignored with a browser-console warning. A snapshot is not encrypted; share links only as intended. See the [URL parameter reference](docs/API.md#url-parameters).

Use **Settings Presets → Export JSON** to save the current editor appearance as a readable versioned file, including local PNG stickers, custom annotation rules and premium settings. **Import JSON** validates the complete file (maximum 2 MB) and loads it into the draft editor without changing the current channel or provider. Apply or OK commits the imported appearance; Cancel discards it. No account credentials or editor theme are exported. Files can contain custom usernames or other trigger text and embedded artwork; review before sharing. Loading a file does not alter existing OBS links.

### Readability and emote sizing

Raster tracing retains useful native source detail toward 96 px independent of display size, preserving larger/wide trace bounds. Small underfit traces can recover missing pigments; broad recovered regions draw before fine accents. The selected brush and original animation duration are preserved. A versioned artwork cache prevents incompatible geometry from being reused. See [architecture](docs/ARCHITECTURE.md#artwork-pipeline).

Wide emotes scale by height while retaining their proportions, including native, traced and animated media. Badges retain containment limits. Very wide traced artwork is uniformly reduced at the raster width budget. Username and text ink adapt for contrast; settings help, replies, role badges, event text and status indicators are easier to read. Large text retains adequate line height without expanding default message spacing.

### Contextual settings

The editor shows the settings that apply to the chosen fill, mode, media ink, animation, trigger or effect. Hidden subordinate values are retained, including custom stroke dash patterns when a built-in pattern is selected. Random fill exposes the union of its possible pattern parameters. Native emote and badge sizing remains available without sketch conversion; the Animate ink switch does not disable independent entry/exit animations. SVG Lab hides Rough controls while viewing the original. Legacy unimplemented premium controls (glow color, particle speed, premium doodles and premium entry) are not exposed; existing preset data is still accepted. Disabling an entire optional premium effect continues to remove that effect from the active configuration. Run `pnpm test:contextual-settings` for an actual browser check.

At low Message Spacing values, the invisible SVG artwork gutter also contracts, reaching 2 px per side at zero for normal-sized messages. This preserves the existing spacing at 16 and above, and keeps comic speech-tail clearance. Danmaku retains collision-safe lane scheduling.

### Print materials

In Basic → Appearance & Doodles, choose Original sketch, Risograph, Linocut, Cyanotype, Photocopied zine or Paper collage. Each print material adds a bounded, static SVG repeat tile and a distinct edge treatment clipped to the canonical bubble silhouette. The original Rough ink remains editable, with a lighter underlying hatch so it does not compete with the print texture. Material colors are optional; user-color bubbles and active provider paint retain their existing color treatment. Text, badge and emote silhouettes are not filtered or clipped by the material layer. Material selection and palette preference travel in version-two OBS URLs and JSON presets; version-one links/files continue to load as Original sketch. The offline stage is useful for comparing materials across modes and backdrops. Run `pnpm test:print-materials` to exercise the real editor and an independent receiving browser.

### Event artwork

Subscriptions and renewals issue a letterpress membership ticket with cut edges, perforation, registration marks and a stamped ink seal. Renewals show the month count only when supplied. Raids unfold a layered cut-paper community newspaper with pennants, an incoming-channel headline and the supplied viewer count. Gifted subscriptions and community gifts arrive as addressed postal stationery: an illustrated postage stamp, opening envelope, postal cancellation and a letter that rises into view. Direct gifts preserve the actual sender and recipient separately; community gifts use the supplied total. These are separate authored compositions, not recolored message bubbles. Sketchy Chat renders their borders, hatching, seals, pennants, envelope folds, stamps, postmarks and doodles as independently seeded Rough.js ink drawings. One shared event clock switches all ink layers together; the paper and handwritten HTML text stay stationary after entry. Disabling Animate Scribble or selecting reduced motion retains a static hand-drawn image. All three compositions use the same live and offline alert path, respect Animate Scribble and reduced motion, and retain the six-second alert lifetime. Other supported alert types use the general alert renderer. Use the Sub, Resub, Raid, Gift and Community gift stage buttons to preview them. The compact overlay prioritizes event artwork over the temporary connection toast. Run `pnpm test:event-artwork` for the Chromium interaction and compact-source checks.

### Offline stage simulator

Open Settings while disconnected, then select **Simulate chat** above the preview. The stage uses the actual chat renderer with your draft settings: switch between all six modes, add individual messages, generate an eight-message burst, or play/pause a stream of synthetic messages. Test deletion, subscription/renewal/raid alerts, and the large-emote area. Choose a theme, light, dark or checkerboard backdrop to check contrast without changing the exported overlay.

Stage messages and assets are local fixtures, separate from provider chat and exported history. The simulator stops and clears on connecting or closing settings; it is never included in the OBS-only view. Playback is a fixed sample cadence, not a network-load benchmark. Use `pnpm test:stage-simulator` for a real Chromium check (local fixture transport instead of live providers).

### Choose a chat mode

Select a layout in **Basic → Chat Mode**. Each mode fits the actual browser
source rather than the size of the entire browser window.

| Mode | Behavior |
| --- | --- |
| Vertical | Bottom-anchored stack; older messages leave the top edge. |
| Horizontal | Bottom-aligned ticker; older messages leave the left edge. |
| Flow | Messages wrap into rows within the available width. |
| Danmaku | Messages travel right to left in measured lanes, waiting for a clear entrance instead of overlapping. |
| Bubble | Stacked speech bubbles with room for their left-hand tails. |
| Comic | Tilted comic panels with bottom speech tails; the tilt remains through entry and exit effects. |

Stacked modes automatically retire fully departed messages. Danmaku adapts
to message dimensions and the source size; the existing message limit bounds
queued traffic. The settings preview stays stationary in Danmaku mode, and
reduced-motion preferences replace travel with timed stationary messages.
Exceptionally short sources may clip oversized messages vertically.
Danmaku retains the same ink, doodles, paint, entrance and exit effects as
other layouts; artwork effects start on visible arrival rather than while queued.

Use `!bigemote Kappa` (or one available emote or local sticker) to show enlarged
artwork in a separate region above chat without covering messages. One request
is active at a time, with an eight-second global cooldown, six seconds of
display after preparation, and a 30-second preparation cap. Clearing chat or
moderation removes the display. Live large-emote commands wait one second before artwork preparation to allow cancellation by moderation; ordinary chat may wait separately for initial paint metadata; local previews bypass the moderation hold. Invalid commands remain ordinary messages.
The closed Settings launcher hides when the pointer leaves the window on
pointer-capable desktops; keyboard focus and touch remain supported.

The same user-colored outlines and 7TV-painted paper fills apply across all six layouts.
For compact OBS sources, the configured message width is constrained to the
available viewport. The layouts have been regression-tested in Chromium
at 760×420 and 320×300, including mode changes and message expiration.
Native OBS qualification is separate from Chromium layout checks; see [architecture](docs/ARCHITECTURE.md) for scoped historical verification.

### Animation performance

Artwork is traced locally using WASM workers and the same ink renderer for still
and animated images. Finished frames share lossless atlas textures. By default,
**Optimize long animations** in Basic → Emotes & Badges halves retained source
frames for emotes above 60 frames while keeping the original loop duration.
Adjust the threshold (16–240) or disable it for full motion detail. Shorter
emotes and badges are unaffected. Long animations show a scribble loader while
conversion completes; generated artwork is cached.

The app decodes full source animations within its safety bounds (2 MiB, 512px
source dimensions and 4,096 frames). Unsupported or unreadable media can retain
native animation instead of being frozen. After initial loading, cached artwork
and the sample preview can be used offline; live chat needs a connection.

## Run locally

The CI toolchain uses Node.js 22 and pnpm 9.15.9 (see package.json).

```bash
git clone https://github.com/myrqyry/sketchy-chat.git
cd sketchy-chat
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. The settings editor includes synthetic preview
artwork even without a channel connection.

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm build:pages
pnpm preview
```

The production output is in `dist/`. The included Vercel configuration builds
the app and exposes the restricted emote endpoint. GitHub Pages builds use
`pnpm build:pages` with the `/sketchy-chat/` base, and the Pages workflow
deploys `dist/` on pushes to main. The static app tries provider CDNs directly,
then uses the existing allowlisted Vercel image endpoint when CORS blocks
pixel access. The local relay and OAuth server are not hosted by Pages.
For YouTube on Pages, set the optional repository variable
`PUBLIC_YOUTUBE_API_KEY` to an appropriately origin/API-restricted public
client key. Do not set a private token or client secret in this variable.
Without this configuration, YouTube requires an authorized native feed, an alternative configured host, local OAuth or the local public reader.

### Optional provider credentials

No credentials are necessary for the anonymous Twitch fallback or Kick.
Kick's hosted connector depends on publicly negotiated provider metadata;
changes at the provider can affect availability.

Copy `.env.example` to `.env.local` for optional configuration. Never commit
a populated environment file.

- Local YouTube: a configured API key takes precedence. To use OAuth instead, create a Google OAuth client with YouTube Data API read access;
  register `http://localhost:3000/api/oauth/callback`, set
  `SKETCHY_YOUTUBE_CLIENT_ID` and (if required) `SKETCHY_YOUTUBE_CLIENT_SECRET`,
  then choose Auto or Direct Chatbus and Sign in to YouTube in the local app (without an exact Streamer.bot room). The refresh token stays in a
  gitignored local account file. Hosted OAuth is intentionally disabled.
- Hosted YouTube: `VITE_YOUTUBE_API_KEY` is embedded in client JavaScript.
  Restrict it to the intended origin and YouTube Data API.
- Local Twitch EventSub: optionally configure `VITE_TWITCH_ACCESS_TOKEN` with
  `user:read:chat` and, if needed, `VITE_TWITCH_CLIENT_ID`.
  These client variables are visible in the bundle; never deploy a personal
  access token to a public site.
- Local TikTok: the pinned Node connector reads optional host-process `SIGN_API_KEY` and `SIGN_API_URL` (default `https://api.eulerstream.com`) before initialization. Set them in the process environment if required; do not expose signing credentials in browser settings or Vite-prefixed variables.

## Optional local Streamer.bot source

Sketchy can use an explicitly configured Twitch, Kick or YouTube Streamer.bot
room through its existing local Vite dev/preview relay. Other rooms follow the selected backend and normal provider routes. Chatterino-only does not select the Streamer.bot relay. No separate service or browser
extension is required.

Set `SKETCHY_STREAMERBOT_CONFIG` in the trusted local server environment
(or ignored `.env.local`), as JSON with these fields:

```json
{"platform":"youtube","channelName":"Your channel","channelId":"UC1234567890123456789012","videoId":"AbCdEfGhI12","url":"ws://127.0.0.1:8080/","password":"YOUR_LOCAL_PASSWORD"}
```

For Twitch or Kick, use the broadcaster login as `channelName` (1–25 letters, digits or underscores), omit `videoId`, and optionally pin the numeric `channelId` (1–32 digits). Omitting `platform` selects Twitch. YouTube requires a display name, a UC channel ID with 22 suffix characters and an exact 11-character video ID. A nonempty password is required. Omit `url` for `ws://127.0.0.1:8080/`;
non-loopback connections require WSS. Never place the actual password in
tracked files, browser settings, OBS URLs or a VITE_ variable.

Restart the local host after configuration. In Basic → Channel Connection select Auto or Direct Chatbus, then choose
the matching platform and channel/video, then Connect (or use the
usual OBS URL). The settings panel identifies the configured local feed.
The host shares one upstream socket across matching browser clients. Only
authenticated explicitly live events are relayed. Streamer.bot moderation coverage is incomplete; choose a direct provider route or an authorized native feed when its event support meets the requirement.
The hosted/static Pages edition does not probe or enable this local feature.
Do not forward the local relay endpoints through a public proxy.

Verification: `pnpm test:streamerbot` exercises the local Vite host, SDK and Chromium overlay against an authenticated controlled YouTube WebSocket fixture. Live Streamer.bot qualification requires a separate account test.

## Contributing and reporting issues

Please include the platform, browser or OBS version, steps to reproduce, and
whether the issue occurs with sketchy emotes enabled. Avoid posting chat tokens,
API keys, personal chat logs or account data.

## Verification

Browser regressions use Playwright and Chromium (default executable `/usr/bin/chromium`; set `BROWSER_BIN` to override). The fixture checks do not imply native OBS or live-provider qualification. The live-CDN motion check requires provider access; the GPU check is a separate hardware experiment.

| Command | Scope |
|---|---|
| `pnpm test:emote-motion` | Live-CDN artwork, animated atlas timing and pixel parity |
| `pnpm test:wide-emotes` | Height fitting, native and traced media, frame timing and badge containment |
| `pnpm test:emote-detail` | Fine pigment recovery in final small-size ink |
| `pnpm test:provider-metadata` | Normalized badges, roles and paints |
| `pnpm test:anonymous-twitch` | Production anonymous IRC hook with controlled WebSocket |
| `pnpm test:local-provider-relay` | Room pooling, scoped events and cleanup |
| `pnpm test:native-feed` | Native SSE discovery, scope and direct fallback |
| `pnpm test:gpu-ink` | Isolated WebGPU/CPU parity benchmark; suitable adapter required |
| `pnpm test:streamerbot` | Authenticated local relay with controlled fixture |
| `pnpm test:chat-modes` | Six layouts, lane safety and narrow source |
| `pnpm test:message-spacing` | Compact artwork gutters |
| `pnpm test:stage-simulator` | Offline interactive stage |
| `pnpm test:contextual-settings` | Conditional controls, saved values and mobile settings |
| `pnpm test:print-materials` | Canonical texture alignment and portable style |
| `pnpm test:event-artwork` | Subscription, raid and gift artwork |
| `pnpm test:paint-bubbles` | Gradient/solid paper pixel checks |

Optional regression inputs:

| Environment variable | Command / behavior |
|---|---|
| `EMOTE_FULL_FRAMES=1` | Emote motion: retain all source frames |
| `DETAIL_CAPTURE`, `PAINT_PROOF_SCREENSHOT`, `EMOTE_PROOF_SCREENSHOT` | Corresponding detail, paint or motion check: screenshot file path |
| `MODES_PROOF_DIR` | Layout check: directory for mode and preview screenshots |
| `CHAT_EXTRAS_ONLY=1` | Layout check: skip the six primary mode passes; run supplementary checks |
| `EVENT_CAPTURE=1`, `MATERIAL_CAPTURE=1`, `SPACING_CAPTURE=1` | Corresponding artwork, material or spacing check: write PNG proof files under `/tmp` |

For the remaining standalone fixtures, use `node scripts/check-portable-style.mjs`, `node scripts/check-portable-preset.mjs`, `node scripts/check-border-morph.mjs`, and the commands in the [decorative motion](docs/DECORATIVE_MOTION.md) and [local stickers](docs/LOCAL_STICKERS.md) guides.

## License and credits

Sketchy Chat is source-available under the [Elastic License 2.0](LICENSE).
You can use, inspect, modify and redistribute it under the license terms;
providing a competing hosted or managed service with substantial functionality
is restricted. This is not an OSI-approved open-source license.

Built with React, Rough.js, GSAP, VTracer, Rustorizer, and
[Chatbus](https://github.com/myrqyry/chatbus). See [NOTICE](NOTICE) and
[emoji attribution](public/emoji/README.md) for third-party terms.
Not affiliated with Twitch, Kick, YouTube, TikTok, 7TV, BTTV or FFZ.

### Technical documentation

[Architecture](docs/ARCHITECTURE.md) · [Internal API and configuration](docs/API.md) · [7TV name paints](docs/7tv-name-paints.md) · [Decorative motion](docs/DECORATIVE_MOTION.md) · [SVG Lab](docs/SVG_ROUGH_LAB.md) · [Local stickers](docs/LOCAL_STICKERS.md). Live image-paint delivery and native OBS CEF require separate qualification.

### Shared emote image access

Sketchy Chat uses the pinned Chatbus image URL policy for its CORS-readable image fallback. Local and hosted modes retain the same-origin endpoint; the Pages build uses the existing restricted Sketchy Chat service also available to Hitumote and Overlay Kit on the shared Pages origin. Direct provider access remains preferred.
