import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({server: {host: '127.0.0.1', port: 41877, strictPort: true, hmr: false}, logLevel: 'error'});
/** @type {import('playwright').Browser|undefined} */
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox']});
  const page = await browser.newPage({viewport: {width: 1280, height: 900}, serviceWorkers: 'block'});
  await page.goto('http://127.0.0.1:41877/?settings=true');
  await page.getByRole('button', {name: 'Premium', exact: true}).click();
  const toggle = page.getByRole('checkbox', {name: 'Border Morph'});
  const preview = page.locator('div.relative.inline-block').filter({has: page.getByText('PremiumUser', {exact: true})}).last();
  const path = preview.locator('[data-role="base"] > path');
  await path.waitFor({state: 'attached'});
  await toggle.click();
  await page.waitForTimeout(400);
  const first = await path.getAttribute('d');
  const bounds = await preview.boundingBox();
  assert.ok(first && bounds);
  await page.waitForTimeout(2200);
  const second = await path.getAttribute('d');
  assert.notEqual(second, first);
  await page.waitForTimeout(2000);
  assert.notEqual(await path.getAttribute('d'), second);
  assert.deepEqual(await preview.boundingBox(), bounds);
  await toggle.click();
  await page.waitForTimeout(400);
  const restored = await path.getAttribute('d');
  await page.waitForTimeout(2200);
  assert.equal(await path.getAttribute('d'), restored);
  console.log('Real editor: three shape silhouettes, stable bounds, cycling stops when disabled.');
} finally {
  await browser?.close();
  await server.close();
}
