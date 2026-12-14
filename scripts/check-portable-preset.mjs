/* global localStorage, sessionStorage */
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const server = await createServer({
  server: { host: '127.0.0.1', port: 41878, strictPort: true, hmr: false },
  logLevel: 'error',
  plugins: [{
    name: 'fixture-chat-transport', enforce: 'pre',
    resolveId(id) {
      if (id === './hooks/useSketchyChat') return resolve('test/fixtures/chat-mode-transport.ts');
    },
  }],
});
/** @type {import('playwright').Browser|undefined} */
let browser;
try {
  await server.listen();
  const base = 'http://127.0.0.1:41878/?settings=true';
  browser = await chromium.launch({ executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const source = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await source.addInitScript(() => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({
      channel: 'source_fixture', chatMode: 'flow', roughness: 3, themeColor: '#aa4422',
      localStickers: [{ code: ':ink:', url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSuoAAAAASUVORK5CYII=' }],
      triggerRules: [{ id: 'r1', type: 'keyword', pattern: 'hello café', effect: 'circle' }],
      premiumStyle: { borderMorph: { shapes: ['rectangle', 'ellipse'], interval: 2 } },
    }));
  });
  await source.goto(base);
  const downloadPromise = source.waitForEvent('download');
  await source.getByRole('button', { name: 'Export JSON' }).click();
  const download = await downloadPromise;
  const filePath = await download.path();
  const exported = await readFile(filePath, 'utf8');
  assert.ok(!exported.includes('source_fixture'));
  assert.ok(exported.includes(':ink:') && exported.includes('hello café') && exported.includes('borderMorph'));

  const receiver = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await receiver.addInitScript(() => {
    if (sessionStorage.getItem('preset-initialized') === null) {
      localStorage.setItem('scribble-settings-v2', JSON.stringify({ channel: 'receiver_fixture', chatMode: 'vertical' }));
      sessionStorage.setItem('preset-initialized', 'yes');
    }
  });
  await receiver.goto(base);
  await receiver.getByLabel('Preset JSON file').setInputFiles(filePath);
  await receiver.getByText('Preset loaded into the editor. Apply to save changes.').waitFor();
  assert.equal(await receiver.getByRole('textbox', { name: 'Twitch channel' }).inputValue(), 'receiver_fixture');
  await receiver.getByRole('button', { name: 'Apply', exact: true }).click();
  await receiver.waitForTimeout(650);
  await receiver.reload();
  await receiver.getByRole('button', { name: 'Export JSON' }).waitFor();
  assert.equal(await receiver.locator('.chat-message-viewport').getAttribute('data-chat-mode'), 'flow');
  assert.equal(await receiver.getByRole('textbox', { name: 'Twitch channel' }).inputValue(), 'receiver_fixture');
  const roundTripPromise = receiver.waitForEvent('download');
  await receiver.getByRole('button', { name: 'Export JSON' }).click();
  const roundTrip = await roundTripPromise;
  assert.deepEqual(JSON.parse(await readFile(await roundTrip.path(), 'utf8')), JSON.parse(exported));
  await receiver.getByLabel('Preset JSON file').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"version":999}'),
  });
  await receiver.getByText('Invalid or unsupported Sketchy Chat preset.').waitFor();
  assert.equal(await receiver.locator('.chat-message-viewport').getAttribute('data-chat-mode'), 'flow');
  console.log('Real editor: export, independent profile import, apply, reload, equal re-export, preserved connection, rejected invalid file.');
  await receiver.close();
  await source.close();
} finally {
  await browser?.close();
  await server.close();
}
