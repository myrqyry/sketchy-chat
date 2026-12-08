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
try{
 await server.listen();
 browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:800,height:600}});
 /** @type {string[]} */
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);});
 await page.goto(server.resolvedUrls.local[0]+'test/fixtures/local-sticker.html');
 await page.getByLabel('Sticker alias').fill(':ink:');
 const file=process.env.STICKER_FIXTURE;
 if(file === undefined || file === '')throw new Error('Set STICKER_FIXTURE to a PNG exported by ScribblyV');
 await page.getByLabel('Sticker PNG').setInputFiles(file);
 await page.getByText('Added :ink:. Apply settings to use it in new messages.').waitFor();
 await page.getByRole('button',{name:'Apply fixture'}).click();
 const img=page.locator('#message img[alt=":ink:"]');
 await img.waitFor();
 await img.evaluate(i=>{ if (!(i instanceof HTMLImageElement)) throw new Error('Expected image'); return i.decode(); });
 const src=await img.getAttribute('src');
 assert.ok(src?.startsWith('data:image/png;base64,') === true);
 assert.equal(await img.evaluate(i=>{ if (!(i instanceof HTMLImageElement)) throw new Error('Expected image'); return i.naturalWidth; }),128);
 const imageInfo=await img.evaluate(i=>{
  if (!(i instanceof HTMLImageElement)) throw new Error('Expected image');
  const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
  const ctx=c.getContext('2d');if (ctx === null) throw new Error('Canvas unavailable');ctx.drawImage(i,0,0);
  const pixels=ctx.getImageData(0,0,c.width,c.height).data;
  let clear=0,ink=0;for(let n=3;n<pixels.length;n+=4){if(pixels[n]===0)clear++;if(pixels[n]>100)ink++;}
  return {clear,ink};
 });
 assert.ok(imageInfo.clear>0&&imageInfo.ink>0);
 await page.reload();
 await img.waitFor();assert.equal(await img.getAttribute('src'),src);
 await page.getByRole('button',{name:'Remove :ink:'}).click();
 await page.getByRole('button',{name:'Apply fixture'}).click();
 await img.waitFor({state:'detached'});
 assert.match(await page.locator('#message').innerText(),/:ink:/);
 assert.deepEqual(errors,[]);
 console.log('LOCAL_STICKER_BROWSER_PASS',imageInfo);
}finally{await browser?.close();await server.close();}
