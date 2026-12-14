/* global localStorage, sessionStorage, navigator, window, getComputedStyle */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const server = await createServer({
  server: { host: '127.0.0.1', port: 41876, strictPort: true, hmr: false },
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
  const base = 'http://127.0.0.1:41876/';
  browser = await chromium.launch({ executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const editor = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await editor.newPage();
  // Seed only a disposable browser profile with synthetic settings.
  await page.addInitScript(() => {
    localStorage.setItem('scribble-settings-v2', JSON.stringify({
      channel: 'portable_test', chatMode: 'flow', themeColor: '#ff7755', opacity: .65,
      messageSpacing: 24, roughness: 3, messageFont: 'Indie Flower', animateScribble: false,
    }));
  });
  await page.goto(base + '?settings=true&token=fixture');
  const copy = page.getByRole('button', { name: 'Copy OBS URL' });
  await copy.click();
  await page.getByRole('button', { name: 'OBS URL copied' }).waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const url = new URL(copied);
  assert.equal(url.searchParams.get('channel'), 'portable_test');
  assert.equal(url.searchParams.has('token'), false);
  assert.ok(url.hash.startsWith('#style='));
  assert.ok(url.href.length < 8192);

  const receiver = await browser.newContext({ viewport: { width: 800, height: 600 }, serviceWorkers: 'block' });
  const target = await receiver.newPage();
  await target.addInitScript(() => {
    if (sessionStorage.getItem('fixture-initialized') === null) {
      localStorage.setItem('scribble-settings-v2', JSON.stringify({ roughness: 5, themeColor: '#123456', chatMode: 'vertical' }));
      sessionStorage.setItem('fixture-initialized', 'yes');
    }
  });
  await target.goto(copied);
  await target.locator('.chat-message-viewport').waitFor({ state: 'attached' });
  await target.evaluate(() => {
    window.dispatchEvent(new CustomEvent('fixture-chat', { detail: [{
      id: 'portable-proof', username: 'Ink', color: '#77aa88', message: 'A portable style',
      content: 'A portable style', parsedContent: [{ type: 'text', content: 'A portable style' }],
      badges: null, timestamp: 1,
    }] }));
  });
  await target.locator('[data-message-id="portable-proof"]').waitFor();
  assert.equal(await target.locator('.chat-message-viewport').getAttribute('data-chat-mode'), 'flow');
  assert.equal(await target.locator('.message-stack').evaluate(el => getComputedStyle(el).opacity), '0.65');
  assert.equal(await target.locator('.message-stack').evaluate(el => getComputedStyle(el).gap), '14px');
  assert.equal(await target.locator('#sketchy-settings-sidebar').count(), 0);
  // Reload without the snapshot: the receiving profile must not have been changed.
  await target.waitForTimeout(650);
  await target.goto(base + '?settings=false');
  await target.locator('.chat-message-viewport').waitFor({ state: 'attached' });
  assert.equal(await target.locator('.chat-message-viewport').getAttribute('data-chat-mode'), 'vertical');
  console.log('Portable link:', url.href.length, 'characters; actual copy button, independent receiving browser, rendered flow/opacity/gap, original profile preserved.');
  await receiver.close();
  await editor.close();
} finally {
  await browser?.close();
  await server.close();
}
