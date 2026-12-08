# Bundled emoji SVG artwork

These assets are generated locally by `scripts/generate-noto-emoji.mjs` at
`pnpm dev` and `pnpm build`. Generated files are ignored by Git; the source
dependencies and exact versions are pinned in `pnpm-lock.yaml`.

- **Noto Emoji**, Google Inc., distributed as `@iconify-json/noto@1.2.10`.
  Artwork license: [Apache-2.0](https://github.com/googlefonts/noto-emoji/blob/main/svg/LICENSE).
  This is the preferred vector source, matching the standalone Roughifier.
- **Twemoji**, used only where the Noto character set has no matching icon
  (notably country flags and keycaps). Packaged as `@twemoji/svg@15.0.0`
  (package metadata: MIT); Twemoji artwork attribution:
  [Twemoji](https://github.com/jdecked/twemoji),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

No emoji CDN is consulted by the running overlay. Files are same-origin static
SVG assets. They use the *existing* Sketchy Emotes toggle, Roughifier options,
cache, and offline/PWA mechanism. The browser keeps the native Unicode glyph
when sketchy emotes are switched off; unmapped glyphs remain readable text.

License text for Noto artwork is included in [LICENSE-NOTO-APACHE-2.0.txt](LICENSE-NOTO-APACHE-2.0.txt).
The Twemoji SVG package notice is included in [LICENSE-TWEMOJI-PACKAGE-MIT.txt](LICENSE-TWEMOJI-PACKAGE-MIT.txt);
its artwork remains subject to CC BY 4.0 as linked above. Generated and
sketch-rendered emoji retain the original attribution and may be modified
relative to the source SVGs.
