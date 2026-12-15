# SVG Lab / reusable SVG roughifier

Sketchy Chat includes a local SVG-to-Rough.js tool in **Settings → SVG Lab**. Upload a `.svg` file or paste SVG markup, click **Render SVG**, choose **Rough** or **Original**, edit the applicable fields of the **16-setting Rough.js form** (including fill style, multistroke, curve settings and seed), or use the icon appearance controls for size, stroke width, padding, mirroring, rotation, and diagonal shortcuts. **Copy SVG** or **Download SVG** exports the resulting vector document.

It uses the vector paths and their paint attributes; it does **not** rasterize or trace the input. The result is a standalone SVG. It runs in the browser and does not send uploaded artwork to a provider.

## Reuse outside the settings panel

The vector conversion engine is included under `vendor/svg-roughifier/src/` and exposed through `utils/roughSvg.ts`. It is self-contained and uses browser DOM (DOMParser and XMLSerializer), Rough.js and DOMPurify. See the [source snapshot notes](../vendor/svg-roughifier/VENDORED.md).

```ts
import {
  convertSvgToRoughMarkup,
  sanitizeSvgMarkup,
  SVG_ROUGH_PRESETS,
  svgMarkupToDataUrl,
} from './utils/roughSvg';

const clean = sanitizeSvgMarkup(svgSource);
const roughSvg = convertSvgToRoughMarkup(clean, {
  ...SVG_ROUGH_PRESETS.noto,
  roughness: 1.5,
  seed: 42, // Optional fixed positive seed for repeatable output
});
const imgUrl = svgMarkupToDataUrl(roughSvg);
```

The reusable viewer component is `components/RoughSvgSurface.tsx`: it displays source and output through inert image URLs and exposes both SVG strings through a ref. `components/RoughSvgWorkbench.tsx` provides the complete upload/paste/preview/export UI.

Available presets are `noto` (the parameters recovered from Uwarp's Noto Emoji selector), `soft` (lighter hachure), and `bold` (cross-hatch). **The conversion algorithm uses this repository's existing Rough.js renderer**, rather than Uwarp's `react-rough-fiber`. The results are similar in technique but are not asserted pixel-identical to Uwarp.

## Live emote, badge and message controls

**Basic → Emotes & Badges** uses one editor with an Emote/Badge selector and independent presets by default. **Size and Stroke** are the only image-specific sliders above the settings. In Noto mode, the **applicable fields of the 16-setting Roughifier form are directly editable**, grouped and rendered like the standalone tool, with a range and exact numeric value wherever appropriate. There is no secondary ink disclosure, and neither Roughness nor Fill weight is duplicated. Classic mode presents four compact image sliders. With linking off, editing one image profile does not alter the other. The starting emote profile uses roughness 1.4, fill weight 1.5 and 1.5-unit hatch spacing; badges use roughness 1, fill weight 0.8, 3-unit hatch spacing and single strokes for legibility. These are Sketchy Chat's tuned defaults, **not** a claim that Uwarp used different emote and badge profiles.

When **Share Rough ink across emotes, emoji & badges** is enabled, the Emote/Badge switcher and per-type preset menus are hidden in favor of one shared ink editor. Badge ink then resolves from the emote/Unicode-emoji profile, while badge size and stroke width remain separate and badges keep their no-outline policy. The original badge profile is retained so turning linking off restores it without rewriting saved values.

**Unicode emoji in chat** follow exactly the same Sketchy Emotes toggle, emote rough settings, and asset cache. Parsed emoji graphemes (including skin tones and ZWJ combinations) resolve to local Noto SVGs, with a locally bundled Twemoji fallback for unsupported Noto characters such as flags and keycaps. With Sketchy Emotes disabled they remain normal Unicode text. There is no separate emoji-specific control or remote emoji API. The locally served asset set is generated from pinned dev dependencies by `scripts/generate-noto-emoji.mjs`; see `public/emoji/README.md` for attribution.

Legacy settings migration retains the stored emote roughness (2.7 fallback), derives missing badge roughness from message roughness + 0.4, and initializes missing badge hatch options from shared values. Independent editing is available when linking is off. Changing a badge preset does not overwrite message or emote settings.

**Sketch Style** controls message-bubble rendering, independently of images. Rough.js stroke, fill, hachure, curve and multistroke controls include **Fill Shape Roughness Gain**, **Fill Dash Pattern** and **Message Seed Variation**. Each dash and gap length must be strictly positive, with paired values; invalid intermediate text never updates the renderer. The seed offset changes the deterministic geometry *within each message* while preserving different shapes between messages. The Sketch Style preview passes the stroke dash settings too, rather than silently displaying a different pattern.

## Handling and limits

- Sanitization strips scripts, external image resources, event handlers, and unsafe links. SVG is never injected as executable app markup.
- The input limit is 512,000 characters, at most 250 SVG shapes, and a viewBox no larger than 2048 units per axis. External SVG references and some advanced SVG features may not survive conversion; review complex artwork.
- Native SVG fills, local gradients, nested groups/transforms, and geometry primitives are supported. The **live emote and badge pipeline** uses the same shared vector converter for source SVG artwork. Raster emotes use VTracer geometry, bounded Rustorizer pigment recovery and interior contours with either brush. Display and trace sizes are independent; native detail targets 96 px while preserving larger/wide budgets. Recovered broad regions precede small details. Badges retain their alpha-clipped hatching and no enclosing silhouette; animation frames retain their timing.
- The lab keeps the most recent successfully rendered source when invalid input is submitted. Slider/preset adjustments affect only the lab, not stream settings. Separately, **Settings → Basic → Emotes & Badges → Noto Vector Ink** controls whether the live raster-emote/badge geometry uses Noto or Classic ink; the choice persists with saved settings and presets. Native SVG sources always take the direct vector path instead of being raster-traced. For a look closer to the recovered Noto preset, set **Emote Roughness** near `1.0` and **Emote Fill Weight** near `1.5`; existing user-selected roughness remains in control.

Tests: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm lint`, `pnpm test:emote-detail` and `pnpm test:wide-emotes`.
