/* global window, CustomEvent, navigator */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
const server = await createServer({
  server: { host: '127.0.0.1', port: 41880, strictPort: true, hmr: false },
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
  const base = 'http://127.0.0.1:41880/';
  browser = await chromium.launch({ executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const editor = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: 'block' });
  const page = await editor.newPage();
  const errors = [];
  page.on('pageerror', error => { errors.push(error.message); });
  await page.goto(base + '?settings=true&channel=material_fixture');
  const sample = page.locator('[data-chat-preview-sample]');
  await sample.locator('[data-role="base"] > path').waitFor({state: 'attached'});
  const material = page.getByRole('combobox', {name: 'Print material'});
  for (const [label, id] of [['Risograph','risograph'], ['Linocut','linocut'], ['Cyanotype','cyanotype'], ['Photocopied zine','xerox'], ['Paper collage','collage']]) {
    await material.click();
    await page.getByRole('option', {name: label, exact: true}).click();
    const surface = sample.locator('[data-print-material=' + id + '] [data-material-surface]');
    await surface.waitFor({state: 'attached'});
    assert.equal(await surface.getAttribute('d'), await sample.locator('[data-role="base"] > path').getAttribute('d'));
    assert.equal(await sample.locator('[data-print-material]').count(), 1);
    assert.equal(await sample.locator('[data-print-material] filter').count(), 0);
    if (process.env.MATERIAL_CAPTURE === '1') {
      await page.locator('.chat-board').screenshot({path: '/tmp/sketchy-material-' + id + '.png'});
    }
  }
  await material.click();
  await page.getByRole('option', {name: 'Original sketch', exact: true}).click();
  await sample.locator('[data-print-material]').waitFor({state: 'detached'});
  await material.click();
  await page.getByRole('option', {name: 'Risograph', exact: true}).click();
  await sample.locator('[data-print-material=risograph]').waitFor({state: 'attached'});
  await page.getByRole('button', {name: 'Copy OBS URL'}).click();
  await page.getByRole('button', {name: 'OBS URL copied'}).waitFor();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const target = await browser.newPage({ viewport: {width: 800, height: 600}, serviceWorkers: 'block' });
  await target.goto(url);
  await target.locator('.chat-message-viewport').waitFor({state: 'attached'});
  await target.evaluate(() => {
    window.dispatchEvent(new CustomEvent('fixture-chat', {detail: [{
      id: 'material-proof', username: 'Ink', color: '#aabbcc', content: 'Material proof', message: 'Material proof',
      parsedContent: [{type: 'text', content: 'Material proof'}], badges: null, timestamp: 1,
    }]}));
  });
  await target.locator('[data-message-id=material-proof] [data-print-material=risograph]').waitFor({state: 'attached'});
  assert.equal(await target.locator('[data-stage-controls]').count(), 0);
  assert.deepEqual(errors, []);
  await target.close();
  await editor.close();
  console.log('All five material layers, canonical alignment, original reset and independent OBS URL renderer passed.');
} finally {
  await browser?.close();
  await server.close();
}
