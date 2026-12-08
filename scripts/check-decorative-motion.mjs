import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';
const root=resolve(import.meta.dirname,'..');
const override = process.env.PLAYWRIGHT_ENTRY;
const playwright = override !== undefined && override !== ''
  ? /** @type {typeof import('playwright')} */ (await import(pathToFileURL(override).href))
  : await import('playwright');
const { chromium } = playwright;
const server=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:0},logLevel:'error'});
/** @type {import('playwright').Browser | undefined} */
let browser;
try {
 await server.listen();
 browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:640,height:400}});
 /** @type {string[]} */
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.goto(server.resolvedUrls.local[0]+'test/fixtures/decorative-motion.html');
 await page.waitForFunction(()=>document.querySelectorAll('[data-boil-ink]').length>=4);
 const phase=()=>page.evaluate(()=>[...document.querySelectorAll('[data-boil-ink]')].find(e=>getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0)?.getAttribute('data-boil-ink'));
 await page.waitForTimeout(850);
 const first=await phase();
 console.log('initial phase',first,await page.evaluate(()=>({rect:(()=>{const r=document.querySelector('#bubble > div')?.getBoundingClientRect();return r ? {x:r.x,y:r.y,width:r.width,height:r.height} : null;})(),timelines:window.proof.gsap.globalTimeline.getChildren(false,false,true).map(t=>({repeat:t.repeat(),paused:t.paused(),time:t.time(),duration:t.duration(),speed:t.timeScale()}))})));
 await page.waitForFunction(v=>[...document.querySelectorAll('[data-boil-ink]')].some(e=>e.getAttribute('data-boil-ink')!==v&&getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0),first);
 const speeds=await page.evaluate(()=>{
  const {gsap,decorativeBudget}=window.proof;
  const base=gsap.globalTimeline.timeScale();
  const target={x:0};
  const lifecycle=gsap.to(target,{x:100,duration:2});
  const rates=()=>gsap.globalTimeline.getChildren(false,false,true).filter(t=>t.repeat()===-1).map(t=>t.timeScale());
  const before=rates();
  for(let i=0;i<25;i++)decorativeBudget.sample(40);
  const slow=rates(),global=gsap.globalTimeline.timeScale(),entry=lifecycle.timeScale();
  for(let i=0;i<25;i++)decorativeBudget.sample(16);
  const recovered=rates();lifecycle.kill();
  return {base,before,slow,recovered,global,entry};
 });
 assert.ok(speeds.before.length>0);
 assert.deepEqual(speeds.slow,speeds.before.map(v=>v*.7));
 assert.deepEqual(speeds.recovered,speeds.before);
 assert.equal(speeds.global,speeds.base);assert.equal(speeds.entry,1);
 await page.evaluate(()=>{window.scrollTo(0,900);});await page.waitForTimeout(250);
 const stopped=await phase();await page.waitForTimeout(400);assert.equal(await phase(),stopped);
 await page.evaluate(()=>{window.scrollTo(0,0);});await page.waitForFunction(v=>[...document.querySelectorAll('[data-boil-ink]')].some(e=>e.getAttribute('data-boil-ink')!==v&&getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0),stopped);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForTimeout(250);
 assert.equal(await phase(),'0');
 await page.waitForTimeout(300);assert.equal(await phase(),'0');
 assert.equal(await page.evaluate(()=>window.proof.gsap.globalTimeline.timeScale()),1,'reduced motion must not freeze lifecycle clocks');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-boil-ink]')].some(e=>e.getAttribute('data-boil-ink')!=='0'&&getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0));
 await page.evaluate(()=>{window.proof.root.unmount();});
 assert.equal(await page.locator('[data-boil-ink]').count(),0);
 assert.equal(await page.evaluate(()=>window.proof.gsap.globalTimeline.getChildren(false,false,true).filter(t=>t.repeat()===-1).length),0);
 assert.deepEqual(errors,[]);
 console.log('SKETCHY_DECORATIVE_MOTION_BROWSER_PASS',speeds);
}finally{await browser?.close();await server.close();}
