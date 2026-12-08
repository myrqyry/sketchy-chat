import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Rebuild the *local* emoji assets used by chat. The source package versions
 * are pinned in pnpm-lock.yaml; no runtime CDN or network request is needed.
 * Google Noto provides the preferred art. Twemoji fills Noto's gaps
 * (country flags, keycaps, and other Unicode sequences).
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const notoSource = join(root, 'node_modules/@iconify-json/noto');
const twemojiSource = join(root, 'node_modules/@twemoji/svg');
const notoChars = JSON.parse(readFileSync(join(notoSource, 'chars.json'), 'utf8'));
const notoIcons = JSON.parse(readFileSync(join(notoSource, 'icons.json'), 'utf8'));
const destination = join(root, 'public/emoji');
const notoDir = join(destination, 'noto');
const twemojiDir = join(destination, 'twemoji');
mkdirSync(notoDir, { recursive: true });
mkdirSync(twemojiDir, { recursive: true });

const writeIfChanged = (path, contents) => {
  if (existsSync(path) && readFileSync(path, 'utf8') === contents) return;
  writeFileSync(path, contents);
};

let notoCount = 0;
for (const [unicode, name] of Object.entries(notoChars)) {
  const glyph = notoIcons.icons[name] ?? notoIcons.icons[notoIcons.aliases?.[name]?.parent];
  if (!glyph?.body) throw new Error(`Missing SVG body for Noto emoji ${unicode}: ${name}`);
  const width = glyph.width ?? notoIcons.width ?? 128;
  const height = glyph.height ?? notoIcons.height ?? 128;
  const left = glyph.left ?? 0;
  const top = glyph.top ?? 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}">${glyph.body}</svg>`;
  writeIfChanged(join(notoDir, unicode + '.svg'), svg);
  notoCount++;
}

const canonicalize = key => key.toLowerCase().split('-')
  .filter(code => code !== 'fe0f' && code !== 'fe0e').join('-');
const twemojiIndex = {};
for (const source of readdirSync(twemojiSource).sort()) {
  if (!/^[0-9a-f-]+\.svg$/i.test(source)) continue;
  const code = canonicalize(source.slice(0, -4));
  if (code in notoChars || code in twemojiIndex) continue;
  const svg = readFileSync(join(twemojiSource, source), 'utf8');
  writeIfChanged(join(twemojiDir, code + '.svg'), svg);
  twemojiIndex[code] = true;
}
const manifest = join(root, 'utils/notoEmojiFallbacks.json');
writeIfChanged(manifest, JSON.stringify(Object.keys(twemojiIndex).sort()) + '\n');
console.log(`Local emoji assets: ${notoCount} Noto and ${Object.keys(twemojiIndex).length} Twemoji fallback SVGs`);
