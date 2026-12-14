/* global window, document, getComputedStyle, CustomEvent */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const server=await createServer({server:{host:'127.0.0.1',port:41882,strictPort:true,hmr:false},logLevel:'error',plugins:[{
  name:'fixture-chat-transport',enforce:'pre',
  resolveId(id){if(id==='./hooks/useSketchyChat')return resolve('test/fixtures/chat-mode-transport.ts');},
}]});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  for(const mode of ['vertical','horizontal','flow','bubble','comic']){
    const page=await browser.newPage({viewport:{width:1000,height:750},serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0]+'?settings=false');
    await page.locator('.chat-message-viewport').waitFor({state:'attached'});
    await page.evaluate(async mode=>{
      const {useSettingsStore}=await import('/stores/settingsStore.ts');
      useSettingsStore.getState().actions.setSettings(s=>({...s,chatMode:mode,entryAnimation:'none',exitAnimation:'none',animateScribble:false,
        dimensionPreset:'custom',customMessageWidth:240,hideAfter:0,opacity:1,messageSpacing:16,sketchyEmotes:false,sketchyBadges:false,
        messageShape:'rectangle',messageTailEnabled:false,shadowEnabled:false,doodleEnabled:false,forceHighDensity:false,exitEdgeFade:0,channel:''}));
      window.dispatchEvent(new CustomEvent('fixture-chat',{detail:[0,1,2].map(i=>({id:'spacing-'+i,username:'Ink',color:'#ef512a',
        content:'Hello chat',message:'Hello chat',parsedContent:[{type:'text',content:'Hello chat'}],badges:null,timestamp:i}))}));
    },mode);
    await page.locator('[data-message-id="spacing-2"] [data-role="base"] > path').waitFor({state:'attached'});
    const measure=async spacing=>{
      await page.evaluate(async spacing=>{
        const {useSettingsStore}=await import('/stores/settingsStore.ts');
        useSettingsStore.getState().actions.setSettings(s=>({...s,messageSpacing:spacing}));
      },spacing);
      await page.waitForTimeout(350);
      return page.evaluate(()=>{
        const nodes=[...document.querySelectorAll('.message-stack > [data-message-id]')];
        const boxes=nodes.map(n=>{
          const paper=n.querySelector('[data-role="base"] > path').getBoundingClientRect();
          const bounds=n.getBoundingClientRect();
          return {paper:paper.toJSON(),bounds:bounds.toJSON()};
        });
        return {gap:parseFloat(getComputedStyle(document.querySelector('.message-stack')).gap),boxes};
      });
    };
    const normal=await measure(16),tight=await measure(0);
    const axis=mode==='horizontal'||mode==='flow'?'x':'y',end=axis==='x'?'right':'bottom';
    const gaps=result=>result.boxes.slice(1).map((item,i)=>item.paper[axis]-result.boxes[i].paper[end]);
    console.log(mode,JSON.stringify({normal:gaps(normal),tight:gaps(tight),layoutGap:tight.gap}));
    assert.equal(tight.gap,0);
    assert.ok(tight.boxes.length===3,mode+' three messages');
    if(mode!=='comic'){
      assert.ok(gaps(tight).every(g=>g>=-1&&g<=5),mode+' visible paper gap at zero: '+gaps(tight).join(', '));
    }else{
      assert.ok(gaps(tight).every(g=>g<35),mode+' preserves bottom tail clearance without excessive gap');
    }
    assert.ok(gaps(normal).every((g,i)=>g>gaps(tight)[i]),mode+' normal spacing remains larger');
    assert.deepEqual(errors,[]);
    if(process.env.SPACING_CAPTURE==='1')await page.screenshot({path:'/tmp/sketchy-spacing-'+mode+'.png'});
    await page.close();
  }
}finally{await browser?.close();await server.close();}
