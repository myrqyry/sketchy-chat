/* global window, CustomEvent, document, getComputedStyle */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const server = await createServer({
  server: { host: '127.0.0.1', port: 41879, strictPort: true, hmr: false },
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
  const base = 'http://127.0.0.1:41879/';
  browser = await chromium.launch({ executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => { errors.push(error.message); });
  await page.goto(base + '?settings=true');
  const stage = page.getByRole('region', { name: 'Stage simulator' });
  await stage.getByRole('button', { name: 'Simulate chat' }).click();
  const stack = page.getByLabel('Simulated chat messages');
  const cards = stack.locator('[data-message-id^="stage:"]');
  await cards.first().waitFor();
  await stage.getByRole('button', { name: 'Burst' }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-message-id^="stage:"]').length >= 8);
  await stage.getByRole('combobox', { name: 'Stage backdrop' }).click();
  await page.getByRole('option', { name: 'Checker', exact: true }).click();
  assert.equal(await page.locator('.chat-board').getAttribute('data-stage-background'), 'checker');
  assert.match(await page.locator('.chat-board').evaluate(el => getComputedStyle(el).backgroundImage), /conic-gradient/);
  await stage.getByRole('button', { name: 'Sub', exact: true }).click();
  await page.getByText('Sample subscription').waitFor();
  await stage.getByRole('button', { name: 'Big emote' }).click();
  await page.locator('[data-large-emote^="stage:"]').waitFor();
  await stage.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.locator('[data-delete-mask]').first().waitFor({state: 'attached'});
  await stage.getByRole('button', { name: 'Clear', exact: true }).click();
  assert.equal(await cards.count(), 0);
  await stage.getByRole('button', { name: 'Play', exact: true }).click();
  await cards.first().waitFor();
  await stage.getByRole('button', { name: 'Pause', exact: true }).click();
  for (const [name, mode] of [['Horizontal', 'horizontal'], ['Flow', 'flow'], ['Bubble', 'bubble'], ['Comic', 'comic'], ['Danmaku', 'danmaku'], ['Vertical', 'vertical']]) {
    await page.locator('[data-basic-group="chat-mode"]').getByRole('combobox').click();
    await page.getByRole('option', {name, exact: true}).click();
    await page.locator('.chat-message-viewport[data-chat-mode=' + mode + ']').waitFor({state: 'attached'});
    await stage.getByRole('button', {name: 'Message', exact: true}).click();
    await cards.first().waitFor({state: 'attached'});
  }
  await stage.getByRole('button', { name: 'Exit stage' }).click();
  await page.locator('[data-chat-preview-sample]').waitFor();
  assert.equal(await page.locator('[data-message-id^="stage:"]').count(), 0);
  await stage.getByRole('button', { name: 'Simulate chat' }).click();
  await cards.first().waitFor();
  // Synthetic messages never enter the fixture transport; incoming real chat replaces the stage.
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('fixture-chat', { detail: [{
      id: 'actual-fixture', username: 'Real fixture', color: '#88aaff', message: 'Real transport',
      content: 'Real transport', parsedContent: [{ type: 'text', content: 'Real transport' }],
      badges: null, timestamp: 1,
    }] }));
  });
  await page.locator('[data-message-id="actual-fixture"]').waitFor();
  assert.equal(await page.locator('[data-message-id^="stage:"]').count(), 0);
  assert.equal(await stage.count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
  const obs = await browser.newPage({ serviceWorkers: 'block' });
  await obs.goto(base + '?settings=false');
  await obs.locator('.chat-message-viewport').waitFor({ state: 'attached' });
  assert.equal(await obs.locator('[data-stage-controls]').count(), 0);
  assert.equal(await obs.locator('[data-message-id^="stage:"]').count(), 0);
  await obs.close();
  const mobile = await browser.newPage({viewport: {width: 390, height: 844}, serviceWorkers: 'block', isMobile: true, hasTouch: true});
  await mobile.goto(base + '?settings=true');
  await mobile.getByRole('button', {name: 'Simulate chat'}).tap();
  const mobileStage = mobile.getByRole('region', {name: 'Stage simulator'});
  await mobileStage.getByRole('button', {name: 'Message', exact: true}).tap();
  const viewport = await mobile.locator('.chat-message-viewport').boundingBox();
  assert.ok(viewport && viewport.height > 50);
  await mobile.getByRole('button', {name: 'Close settings'}).tap();
  assert.equal(await mobileStage.count(), 0);
  assert.equal(await mobile.locator('[data-message-id^="stage:"]').count(), 0);
  await mobile.close();
  console.log('Stage: real renderer, burst, checker, subscription, large emote, moderation, clear, autoplay, exit, all six modes, mobile exit, transport isolation and OBS-only exclusion.');
} finally {
  await browser?.close();
  await server.close();
}
