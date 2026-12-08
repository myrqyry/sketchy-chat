import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import tailwindcss from '@tailwindcss/vite';
import {createLocalEmotePlugin} from '../server/emote-vite.ts';
import {createHash} from 'node:crypto';
const server=await createServer({root:new URL('..',import.meta.url).pathname,configFile:false,plugins:[tailwindcss(),createLocalEmotePlugin()],server:{host:'127.0.0.1',port:0},logLevel:'error'});
/** @type {import('playwright').Browser | undefined} */
let browser;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1000,height:850},serviceWorkers:'block'});
  /** @type {string[]} */
  const errors=[];
  /** @type {string[]} */
  const workers=[];
  page.on('worker',worker=>{workers.push(worker.url());});
  page.on('pageerror',e=>{errors.push(e.message);});
  page.on('console',msg=>{if(msg.type()==='warning'||msg.type()==='error'||msg.text().startsWith('Atlas raster rounding'))console.log('browser:',msg.text());});
  await page.addInitScript(()=>{
    const observations={sawPending:false,sawRaw:false,firstConvertedMs:0,pendingAfter3s:false};
    const started=window.performance.now();
    const inspect=()=>{
      const section=document.querySelector('section[data-artwork="BTTV long GIF"]');
      if(!section)return;
      const pending=section.querySelector('[data-emote-conversion-scribble]');
      const image=section.querySelector('img[alt="BTTV long GIF"]');
      const atlas=section.querySelector('[data-emote-atlas]');
      if(atlas!==null&&observations.firstConvertedMs===0)observations.firstConvertedMs=Math.round(window.performance.now()-started);
      observations.sawPending ||= pending!==null;
      if(pending!==null && window.performance.now()-started>=3000) observations.pendingAfter3s=true;
      if(image instanceof HTMLImageElement){
        if(image.getAttribute('src')?.startsWith('data:image/')!==true)observations.sawRaw=true;
        else if(observations.firstConvertedMs===0)observations.firstConvertedMs=Math.round(window.performance.now()-started);
      }
    };
    new MutationObserver(inspect).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['src','data-emote-conversion-scribble']});
    window.setInterval(inspect,100);
    Object.defineProperty(window,'emoteLoaderProof',{value:observations});
  });
  await page.goto(server.resolvedUrls.local[0]+'test/fixtures/emote-motion.html'+(process.env.EMOTE_FULL_FRAMES==='1'?'?full=1':''));
  await page.waitForFunction(()=>window.emoteMotionProof!==undefined,{},{timeout:180000});
  const proof=await page.evaluate(()=>window.emoteMotionProof);
  assert.ok(proof);
  console.log(JSON.stringify(proof,null,2));
  if(process.env.EMOTE_PROOF_SCREENSHOT!==undefined)await page.screenshot({path:process.env.EMOTE_PROOF_SCREENSHOT,fullPage:true});
  for(const row of proof){
    assert.equal(row.count,row.expected,row.label+' frame count');
    assert.equal(row.ms,row.expectedMs,row.label+' source timing');
    assert.equal(row.native,false,row.label+' unconverted fallback');
    assert.ok(row.converted,row.label+' converted artwork');
    const image=page.locator('section[data-artwork="'+row.label+'"] '+(row.count>0?'[data-emote-atlas]':'img[alt="'+row.label+'"]'));
    await image.waitFor({state:'visible'});
    if(row.count>0){
      assert.ok(row.pages>0&&row.pages<row.count,row.label+' shared page packing');
      assert.equal(row.tileParity,true,row.label+' cropped atlas pixel parity');
      assert.equal(row.rawPixelMatches,row.sourceCount,row.label+' exact raw-pixel reference comparison for every frame');
      const seen=new Set();
      for(let i=0;i<8;i++){
        const pixels=await image.screenshot({timeout:5000,animations:'allow'});
        seen.add(createHash('sha256').update(pixels).digest('hex'));
        await page.waitForTimeout(80);
      }
      assert.ok(seen.size>1,row.label+' visible pixel motion');
      console.log(row.label,'distinct rendered samples',seen.size);
    }
  }
  assert.equal(await page.evaluate(()=>window.emoteFrameParity),true,'A decoded source frame and the same still must produce identical RGBA pixels');
  console.log('Identical still and animation frame artwork: PASS');
  const loaderProof=await page.evaluate(()=>window.emoteLoaderProof);
  assert.ok(loaderProof.sawPending,'Long emote begins with the scribble loader');
  assert.equal(loaderProof.sawRaw,false,'Never expose the unconverted asset while drawing');
  assert.ok(loaderProof.firstConvertedMs>0,'Drawn animation eventually replaces the loader');
  if(loaderProof.firstConvertedMs>3500)assert.ok(loaderProof.pendingAfter3s,'Scribble survives the former 3-second timeout');
  console.log('Long animation loader:',JSON.stringify(loaderProof));
  assert.ok(workers.some(url=>url.includes('rasterGeometry.worker')),'Actual geometry worker was created');
  assert.equal(await page.evaluate(()=>window.geometryWorkerParity),true,'Worker and main-thread geometry match exactly');
  const geometryStats=await page.evaluate(()=>window.geometryWorkerStats);
  assert.ok(geometryStats && geometryStats.completed>100,'Actual worker geometry jobs completed');
  assert.equal(geometryStats.compatibility,0,'No compatibility-path jobs in this browser');
  console.log('Geometry worker parity: PASS',workers.filter(url=>url.includes('rasterGeometry.worker')).length,JSON.stringify(geometryStats));
  assert.deepEqual(errors,[]);
  if(process.env.EMOTE_PROOF_SCREENSHOT!==undefined){
    await page.evaluate(()=>{window.scrollTo(0,0);});
    await page.screenshot({path:process.env.EMOTE_PROOF_SCREENSHOT,fullPage:true});
  }
}finally{await browser?.close();await server.close();}
