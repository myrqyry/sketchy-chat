# Local authored stickers

In Settings → Triggers → Local stickers, enter a complete alias such as
:ink: and import a PNG. Apply the settings. New incoming messages matching
that exact whitespace-delimited alias render the original art, including
when sketchy emote conversion is enabled. Platform emotes and resolved
Chatbus fragments keep precedence. Existing provider overlay/modifier
handling is retained; the authored base is not re-vectorized.

Import accepts local PNG files up to 2 MB and 2048 pixels on either axis,
decodes and re-encodes them at no more than 128 pixels on either axis.
Storage is bounded to 12 stickers and 96,000 data-URL characters per
sticker. Only validated PNG data URLs and bounded dimensions are accepted
from stored settings; no SVG or remote artwork URL is accepted for local
stickers. Remove an alias before replacing it. No upload, account,
network service, or changes to provider emote sets.

Stickers persist in the current browser's settings storage, not across
different browser profiles or OBS browser-source storage automatically.
They affect future messages, not history. These are static stickers;
pack import/export and animated authoring are not implemented.

Verification: 420 Vitest tests, typecheck, production build, and actual
Chromium import/render/reload/remove using the transparent 128px PNG
exported by ScribblyV. Native OBS CEF and live provider traffic were not
verified. The previously documented broad ESLint failures remain outside
this change.

Run STICKER_FIXTURE=/path/to/export.png node scripts/check-local-sticker.mjs
with local Chromium/Playwright (PLAYWRIGHT_ENTRY and BROWSER_BIN overrides).
