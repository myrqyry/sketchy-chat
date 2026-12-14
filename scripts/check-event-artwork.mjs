/* global window, CustomEvent, getComputedStyle */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const server = await createServer({
  server: {host: '127.0.0.1', port: 41881, strictPort: true, hmr: false},
  logLevel: 'error',
  plugins: [{name: 'fixture-chat-transport', enforce: 'pre', resolveId(id) {
    if (id === './hooks/useSketchyChat') return resolve('test/fixtures/chat-mode-transport.ts');
  }}],
});
/** @type {import('playwright').Browser|undefined} */
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath: process.env.BROWSER_BIN ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox']});
  const base = 'http://127.0.0.1:41881/';
  /** @param {import("playwright").Locator} card */
  async function assertBoil(card) {
    const initial = await card.evaluate(root => {
      const svg = root.querySelector('svg[data-event-ink]');
      if (!svg) throw new Error('Missing authored ink');
      const frames = [...svg.querySelectorAll('[data-event-ink-frame]')];
      return { drawings: frames.map(frame => frame.innerHTML), current:frames.findIndex(frame => getComputedStyle(frame).visibility === 'visible') };
    });
    assert.ok(initial.drawings.length >= 2 && new Set(initial.drawings).size === initial.drawings.length);
    const samples = await card.evaluate(async root => {
      const indices = new Set();
      const name = root.querySelector('.event-person');
      if (!name) throw new Error('Missing event name');
      const start = name.getBoundingClientRect();
      let maxDrift = 0, synchronized = true;
      for(let i=0;i<8;i++) {
        const all = [...root.querySelectorAll('svg[data-event-ink]')].map(svg => [...svg.querySelectorAll('[data-event-ink-frame]')].filter(frame=>getComputedStyle(frame).visibility==='visible').map(frame=>frame.getAttribute('data-event-ink-frame')));
        if(all.some(active=>active.length!==1 || active[0]!==all[0][0])) synchronized=false;
        indices.add(all[0][0]);
        const now=name.getBoundingClientRect();
        maxDrift=Math.max(maxDrift,Math.abs(start.x-now.x),Math.abs(start.y-now.y));
        await new Promise(resolve=>window.setTimeout(resolve,75));
      }
      return {frames:[...indices],maxDrift,synchronized};
    });
    assert.ok(samples.frames.length>1,JSON.stringify(samples));
    assert.ok(samples.synchronized,JSON.stringify(samples));
    assert.ok(samples.maxDrift<1,JSON.stringify(samples));
  }
  const page = await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror', error => {errors.push(error.message);});
  await page.goto(base + '?settings=true');
  await page.getByRole('button', {name:'Simulate chat'}).click();
  const stage = page.getByRole('region', {name:'Stage simulator'});
  await stage.getByRole('button', {name:'Sub',exact:true}).click();
  const membership = page.locator('[data-event-artwork=membership]');
  await membership.waitFor();
  const firstId = await membership.getAttribute('data-event-id');
  await membership.getByText('Sample subscription').waitFor();
  assert.equal(await membership.locator('[data-membership-seal]').count(),1);
  assert.equal(await membership.locator('[data-membership-seal]').evaluate(el=>getComputedStyle(el).animationName),'membership-impression');
  await page.waitForTimeout(1200);
  await assertBoil(membership);
  const membershipBounds = await membership.boundingBox();
  const stageBounds = await stage.boundingBox();
  assert.ok(membershipBounds && stageBounds && membershipBounds.y >= stageBounds.y + stageBounds.height);
  if (process.env.EVENT_CAPTURE === '1') await membership.screenshot({path:'/tmp/sketchy-event-membership.png',animations:'allow'});
  await stage.getByRole('button', {name:'Resub',exact:true}).click();
  await membership.getByText('12 months').waitFor();
  assert.notEqual(await membership.getAttribute('data-event-id'),firstId);
  await stage.getByRole('button', {name:'Gift',exact:true}).click();
  const gift = page.locator('[data-event-artwork=gift-post]');
  await gift.getByText('Inkling',{exact:true}).waitFor();
  await gift.getByText('PaperMoon',{exact:true}).waitFor();
  assert.equal(await gift.locator('[data-gift-flap]').evaluate(el=>getComputedStyle(el).animationName),'gift-open');
  assert.equal(await gift.locator('[data-gift-letter]').evaluate(el=>getComputedStyle(el).animationName),'gift-letter-rise');
  await page.waitForTimeout(1350);
  await assertBoil(gift);
  if (process.env.EVENT_CAPTURE === '1') await gift.screenshot({path:'/tmp/sketchy-event-gift.png',animations:'allow'});
  await stage.getByRole('button', {name:'Community gift',exact:true}).click();
  await gift.getByText('25 gifted subs').waitFor();
  await gift.getByText('The community').waitFor();
  await page.waitForTimeout(1350);
  if (process.env.EVENT_CAPTURE === '1') await gift.screenshot({path:'/tmp/sketchy-event-community-gift.png',animations:'allow'});
  await stage.getByRole('button', {name:'Raid',exact:true}).click();
  const arrival = page.locator('[data-event-artwork=arrival]');
  await arrival.waitFor();
  await arrival.getByText('24',{exact:true}).waitFor();
  assert.equal(await membership.count(),0);
  assert.equal(await arrival.locator('[data-arrival-paper]').count(),2);
  assert.equal(await arrival.locator('.arrival-front').evaluate(el=>getComputedStyle(el).animationName),'arrival-unfold');
  await page.waitForTimeout(1200);
  await assertBoil(arrival);
  if (process.env.EVENT_CAPTURE === '1') await arrival.screenshot({path:'/tmp/sketchy-event-arrival.png',animations:'allow'});
  await arrival.waitFor({state:'detached',timeout:7000});
  await stage.getByRole('button', {name:'Raid',exact:true}).click();
  await arrival.waitFor();
  await stage.getByRole('button', {name:'Exit stage'}).click();
  assert.equal(await page.locator('[data-event-artwork]').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();

  // A provider event enters through the actual App alert boundary, with no editor.
  const obs = await browser.newPage({viewport:{width:320,height:240},serviceWorkers:'block',reducedMotion:'reduce'});
  await obs.goto(base + '?settings=false');
  await obs.locator('.chat-board').waitFor({state:'attached'});
  await obs.evaluate(()=>{
    window.dispatchEvent(new CustomEvent('fixture-alert',{detail:{
      id:'live-raid',type:'raid',user:'Long_Channel_Name_With_Many_Letters',message:'A very long incoming message that should wrap safely on a compact browser source. '.repeat(4),count:123456
    }}));
  });
  const live = obs.locator('[data-event-artwork=arrival]');
  await live.waitFor();
  await live.getByText('123,456',{exact:true}).waitFor();
  assert.equal(await live.locator('.arrival-front').evaluate(el=>getComputedStyle(el).animationName),'none');
  const bounds = await live.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x+bounds.width <= 320 && bounds.y+bounds.height <= 240);
  assert.equal(await obs.locator('[data-stage-controls]').count(),0);
  assert.equal(await obs.locator('[data-connection-status]').evaluate(el=>getComputedStyle(el).visibility),'hidden');
  if (process.env.EVENT_CAPTURE === '1') await obs.screenshot({path:'/tmp/sketchy-event-small.png'});
  await obs.evaluate(()=>{
    window.dispatchEvent(new CustomEvent('fixture-alert',{detail:{
      id:'live-gift',type:'subgift',user:'Long_Recipient_Name_With_Many_Letters',recipient:'Long_Recipient_Name_With_Many_Letters',
      gifter:'Long_Gifter_Name_With_Many_Letters',message:'A very long gift notification '.repeat(10),count:1
    }}));
  });
  const liveGift = obs.locator('[data-event-artwork=gift-post]');
  await liveGift.getByText('Long_Recipient_Name_With_Many_Letters').waitFor();
  assert.equal(await liveGift.locator('[data-gift-letter]').evaluate(el=>getComputedStyle(el).animationName),'none');
  const reducedFrames = () => liveGift.evaluate(root => [...root.querySelectorAll('svg[data-event-ink]')].map(svg => [...svg.querySelectorAll('[data-event-ink-frame]')].filter(frame=>getComputedStyle(frame).visibility==='visible').map(frame=>frame.getAttribute('data-event-ink-frame'))));
  const firstReduced = await reducedFrames();
  await obs.waitForTimeout(500);
  assert.deepEqual(await reducedFrames(),firstReduced);
  assert.ok(firstReduced.every(active=>active.length===1 && active[0]==='0'));
  const giftBounds = await liveGift.boundingBox();
  assert.ok(giftBounds && giftBounds.x>=0 && giftBounds.x+giftBounds.width<=320 && giftBounds.y+giftBounds.height<=240, JSON.stringify(giftBounds));
  if (process.env.EVENT_CAPTURE === '1') await obs.screenshot({path:'/tmp/sketchy-event-gift-small.png'});
  await obs.close();
  console.log('Membership, gift and raid distinct Rough paths, synchronized ink boil, stationary names, event replacement/expiry, compact OBS-only rendering and reduced motion passed.');
} finally {
  await browser?.close();
  await server.close();
}
