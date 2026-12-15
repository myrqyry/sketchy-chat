# 7TV name paints: shared Chatbus, Sketchy presentation

Chatbus is the only 7TV provider substrate. It owns Twitch identity resolution,
v3/v4 API adapters, normalized NamePaint data, caching and invalidation.
Sketchy Chat only constructs and presents its distinct visual layers.

## Data flow

1. Sketchy passes a Twitch user ID to its thin getSevenTVPaint wrapper.
2. Shared Chatbus fetchSevenTvPaintV4Detailed returns typed NamePaint.layers.
3. Sketchy converts normalized ARGB into bounded CSS gradients and colors.
4. PaintedUsername renders independent text-clipped spans per layer, retaining
   the original layer order and separate opacity rather than global dimming.
5. The original accessible name stays visible as a fallback. Decorative
   layers use aria-hidden and do not duplicate accessible spoken text.

The old Sketchy v4 network query/cache was removed. It also previously
constructed invalid CSS with a trailing inherit background layer; that path
is removed. HTTPS-only image source validation and numeric style validation
are preserved at the provider-to-renderer boundary.

## Initial paint admission and message fill

Direct Twitch chat resolves missing paint metadata before admitting the row, with a
750ms maximum wait and a 256-row bounded ordered queue (under pressure, the oldest row is admitted without waiting further). Native-supplied paint
metadata is used directly. Moderation and session teardown cancel pending rows;
late responses may populate Chatbus's cache but never repaint an already visible
message. If the lookup times out, ordinary paper is used for that row. Badges
continue to enrich independently.

The provider's ordered CSS layers color the canonical paper silhouette and speech
tail, not the rough outline. The fill is composited over a light or dark paper
tone at a contrast-safe opacity, without blur. Light paper uses 50% paint over
#fff8f0 with black message ink; dark paper uses 36% over #101018 with white
message ink. This is a contrast-preserving presentation of the original paint,
not an opaque reproduction. The name retains its original
paint treatment. Ordinary ink, boiling frames, textures and the user-color
outline remain independent. Disabling 7TV paints restores the ordinary paper.

Run `pnpm test:paint-bubbles` for the Chromium pixel and alignment regression
using synthetic user colors and normalized paint layers. Hook regression tests
verify initial admission order, timeout and moderation. Live image-paint asset
loading and actual OBS CEF remain unqualified.

## Portable dependency policy

The vendor/chatbus folder is an exact tracked source snapshot of the single
upstream Chatbus implementation, identified by UPSTREAM_COMMIT. It permits
deployment without pushing local commits. Never edit vendored source files;
archive a verified upstream commit and update pnpm-lock.yaml instead.

OverlayKit keeps its own visual presentation and v3-compatible intake,
but both use the same Chatbus source semantics, not competing parsers.

## Evidence boundaries

Chatbus unit tests cover typed v4 normalization and successful and failed
caching. Sketchy tests check the visual projection and the DOM. A Chromium
computed-style probe verified layer opacity and gradient rendering. A live
v4 query was accepted for a public identity with no active paint.
An OBS CEF check, live painted-user v4 sample and actual image-paint asset delivery remain unverified. Chromium verified solid and gradient fill pixels, unchanged ordinary outline colors, replacement and disabling of paint in vertical and danmaku modes.
