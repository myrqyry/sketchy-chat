/* global window, document, CustomEvent */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const server=await createServer({server:{host:'127.0.0.1',port:41883,strictPort:true,hmr:false},logLevel:'error',plugins:[{
  name:'fixture-chat-transport',enforce:'pre',resolveId(id){if(id==='./hooks/useSketchyChat')return resolve('test/fixtures/chat-mode-transport.ts');}
}]});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1100,height:950},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0]+'?settings=false');
  await page.locator('.chat-message-viewport').waitFor({state:'attached'});
  const base='/test/fixtures/wide-emotes/';
  const assets=['square.png','wide.png','wide.gif','wide.webp','wide.svg'];
  await page.evaluate(async ({base,assets})=>{
    const {useSettingsStore}=await import('/stores/settingsStore.ts');
    useSettingsStore.getState().actions.setSettings(s=>({...s,chatMode:'vertical',entryAnimation:'none',exitAnimation:'none',animateScribble:false,
      messageSpacing:0,dimensionPreset:'custom',customMessageWidth:650,hideAfter:0,opacity:1,sketchyEmotes:false,sketchyBadges:false,
      emoteSizeMultiplier:1,messageShape:'rectangle',shadowEnabled:false,doodleEnabled:false,channel:''}));
    window.dispatchEvent(new CustomEvent('fixture-chat',{detail:[{id:'wide-test',username:'Ink',color:'#aa4433',content:'Wide art',
      message:'Wide art',badges:null,timestamp:1,parsedContent:assets.map(asset=>({type:'emote',src:base+asset,alt:asset}))}]}));
  },{base,assets});
  const measure=async name=>{
    const node=page.getByRole('img',{name,exact:true});
    await node.waitFor();
    return node.evaluate(e=>{const b=e.getBoundingClientRect();return {w:b.width,h:b.height,tag:e.tagName,src:e.getAttribute('src')?.slice(0,50),frame:e.getAttribute('data-atlas-frame')};});
  };
  await page.locator('[data-message-id="wide-test"] img').last().waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-message-id="wide-test"] img')].every(e=>e.complete&&e.naturalWidth>0));
  for(const name of assets.slice(1)){
    const m=await measure(name);
    assert.ok(Math.abs(m.w/m.h-3)<.06,name+' native ratio: '+JSON.stringify(m));
    assert.ok(Math.abs(m.h-32)<1,name+' native height');
  }
  await page.evaluate(async()=>{const {useSettingsStore}=await import('/stores/settingsStore.ts');useSettingsStore.getState().actions.setSettings(s=>({...s,sketchyEmotes:true}));});
  await page.waitForFunction(()=>document.querySelectorAll('[data-message-id="wide-test"] [data-emote-atlas]').length===2,{},{timeout:30000});
  await page.waitForFunction(()=>document.querySelectorAll('[data-message-id="wide-test"] img[src^="data:image/svg+xml"]').length===3,{},{timeout:30000});
  await page.waitForTimeout(900);
  const square=await measure('square.png');
  for(const name of ['wide.png','wide.gif','wide.webp']){
    const m=await measure(name);
    // Trace canvas includes the same transparent ink margin on each side;
    // underlying source art remains 3:1. A wide result has the same height.
    assert.ok(Math.abs(m.h-square.h)<1,name+' traced height: '+JSON.stringify(m));
    assert.ok(m.w>square.w*2.3,name+' traced width: '+JSON.stringify(m));
  }
  const svg=await measure('wide.svg');
  assert.ok(Math.abs(svg.w/svg.h-3)<.06&&Math.abs(svg.h-36)<1,'native SVG height fit');
  const proof=await page.evaluate(async ({base})=>{
    const {prepareRasterForTrace}=await import('/utils/sketchyConverter.ts');
    const {getSketchyImage}=await import('/utils/sketchyImage.ts');
    const fit=await prepareRasterForTrace(base+'wide.png',36,'height');
    const [gif,webp,badge]=await Promise.all([
      getSketchyImage(base+'wide.gif',{size:36,sizeFit:'height',boilFrames:1}),
      getSketchyImage(base+'wide.webp',{size:36,sizeFit:'height',boilFrames:1}),
      getSketchyImage(base+'wide.svg',{size:28,outlineRegions:false}),
    ]);
    return {fit:{w:fit.width,h:fit.height,tw:fit.traceWidth,th:fit.traceHeight},
      gif:gif.frameDurations,webp:webp.frameDurations,badge:{w:badge.width,h:badge.height}};
  },{base});
  assert.equal(proof.fit.w,108);assert.equal(proof.fit.h,36);
  assert.equal(proof.fit.tw/proof.fit.th,3);
  assert.deepEqual(proof.gif,[120,180]);assert.deepEqual(proof.webp,[120,180]);
  assert.deepEqual(proof.badge,{w:28,h:9});
  await page.evaluate(async()=>{const {useSettingsStore}=await import('/stores/settingsStore.ts');useSettingsStore.getState().actions.setSettings(s=>({...s,emoteSizeMultiplier:1.5}));});
  await page.waitForFunction(()=>document.querySelectorAll('[data-message-id="wide-test"] [data-emote-atlas]').length===2&&document.querySelectorAll('[data-message-id="wide-test"] img[src^="data:image/svg+xml"]').length===3,undefined,{timeout:30000});
  await page.waitForFunction(()=>document.querySelector('[data-message-id="wide-test"] img[alt="wide.svg"]')?.getAttribute('height')==='54');
  await page.waitForTimeout(900);
  const resizedSquare=await measure('square.png'),resizedWide=await measure('wide.gif');
  assert.ok(Math.abs(resizedSquare.h-resizedWide.h)<1&&resizedWide.h>square.h*1.3,'size slider scales wide and square art equally');
  const resizedSvg=await measure('wide.svg');
  assert.ok(Math.abs(resizedSvg.w/resizedSvg.h-3)<.06&&Math.abs(resizedSvg.h-54)<1,'resized SVG retains its original ratio');
  assert.deepEqual(errors,[]);
  console.log('Native PNG/GIF/WebP/SVG and traced PNG/GIF/WebP/SVG height-fit passed; original motion delays, trace aspect and badge containment preserved.',JSON.stringify(proof));
}finally{await browser?.close();await server.close();}
