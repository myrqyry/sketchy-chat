import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const server=await createServer({server:{host:'127.0.0.1',port:41874,strictPort:true,hmr:false},logLevel:'error',plugins:[{
  name:'fixture-chat-transport',enforce:'pre',
  resolveId(id){if(id==='./hooks/useSketchyChat')return resolve('test/fixtures/chat-mode-transport.ts');},
}]});
/** @type {import('playwright').Browser|undefined} */
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const base=server.resolvedUrls.local[0];
  const failures=[];
  for(const mode of ['vertical','horizontal','flow','bubble','comic','danmaku']){
    const page=await browser.newPage({viewport:{width:760,height:420},serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);});
    try{
      await page.goto(base+'?settings=false');
      await page.locator('.chat-message-viewport').waitFor({state:'attached',timeout:10000});
      await page.evaluate(async mode=>{
        const {useSettingsStore}=await import('/stores/settingsStore.ts');
        useSettingsStore.getState().actions.setSettings(s=>({...s,chatMode:mode,entryAnimation:'paper-slide',exitAnimation:'none',
          animateScribble:false,dimensionPreset:'custom',customMessageWidth:200,hideAfter:0,animationSpeed:1,
          opacity:1,messageSpacing:10,sketchyEmotes:false,sketchyBadges:false,userColorMessageBoxes:true,
          sevenTVPaintsEnabled:true,exitEdgeFade:0,channel:''}));
        const messages=Array.from({length:16},(_,i)=>({
          id:'mode-'+i,username:'Ink '+i,color:'#ef512a',content:'Message '+i+' with some text',
          message:'Message '+i+' with some text',parsedContent:[{type:'text',content:'Message '+i+' with some text'}],
          badges:null,timestamp:i,sevenTVPaint:{layers:[{backgroundImage:'linear-gradient(90deg,#ff0055,#00ccff)',opacity:1}]} }));
        window.dispatchEvent(new CustomEvent('fixture-chat',{detail:messages}));
      },mode);
      await page.waitForTimeout(1800);
      const result=await page.evaluate(()=>{
        const viewport=document.querySelector('.chat-message-viewport');
        const box=viewport.getBoundingClientRect();
        const nodes=[...viewport.querySelectorAll('[data-message-id]')].map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.messageId,x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,paint:!!e.querySelector('[data-outline-paint]'),tail:!!e.querySelector('[data-role="tail"]'),position:getComputedStyle(e).position,rotation:getComputedStyle(e.querySelector('[data-comic-panel]')??e).rotate,state:e.dataset.danmakuState,visibility:getComputedStyle(e).visibility};});
        const visible=nodes.filter(r=>r.visibility!=='hidden'&&r.right>box.left&&r.x<box.right&&r.bottom>box.top&&r.y<box.bottom);
        return {box:box.toJSON(),nodes,visible,scroll:[viewport.scrollLeft,viewport.scrollTop],overflow:getComputedStyle(viewport).overflow};
      });
      console.log(mode,JSON.stringify(result));
      assert.deepEqual(errors,[]);
      assert.ok(result.visible.length>0,mode+' visible messages');
      assert.ok(result.visible.some(n=>n.paint),mode+' paint');
      if(mode!=='danmaku'){
        assert.ok(result.visible.some(n=>n.id==='mode-15'),mode+' newest visible');
        assert.ok(result.nodes.length<16,mode+' offscreen cleanup');
      }
      if(mode==='danmaku'){
        assert.ok(result.nodes.filter(n=>n.state==='flying').every(n=>n.position==='absolute'&&n.y>=result.box.top&&n.bottom<=result.box.bottom+1),'danmaku lanes inside viewport');
        for(const [i,a] of result.visible.entries())for(const b of result.visible.slice(i+1))
          assert.ok(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,'danmaku messages do not intersect');
        const before=result.nodes[0].x;await page.waitForTimeout(500);
        const after=await page.locator('[data-message-id="mode-0"]').boundingBox();
        assert.ok(after&&after.x<before,'danmaku travels right to left');
      }
      if(mode==='comic')assert.ok(result.visible.every(n=>n.rotation!=='none'&&n.rotation!=='0deg'),'comic retains independent rotation after paper-slide entry');
      if(mode==='bubble'||mode==='comic')assert.ok(result.visible.every(n=>n.tail),mode+' tails');
      if(process.env.MODES_PROOF_DIR!==undefined&&process.env.MODES_PROOF_DIR!=='')await page.screenshot({path:process.env.MODES_PROOF_DIR+'/'+mode+'.png'});
    }catch(error){failures.push(mode+': '+String(error));}
    finally{await page.close();}
  }
  const preview=await browser.newPage({viewport:{width:1100,height:700},serviceWorkers:'block'});
  try{
    await preview.goto(base+'?settings=true');
    await preview.locator('[data-chat-preview-sample]').waitFor();
    await preview.locator('[data-basic-group="chat-mode"]').getByRole('combobox').click();
    await preview.getByRole('option',{name:'Danmaku',exact:true}).click();
    await preview.locator('.chat-message-viewport[data-chat-mode="danmaku"] .danmaku-preview').waitFor();
    await preview.waitForTimeout(1400);
    const visible=await preview.evaluate(()=>{const v=document.querySelector('.chat-message-viewport').getBoundingClientRect();const m=document.querySelector('[data-chat-preview-sample] [data-message-id]').getBoundingClientRect();return m.right>v.left&&m.left<v.right&&m.bottom>v.top&&m.top<v.bottom;});
    console.log('danmaku preview visible',visible);
    const first=await preview.locator('[data-chat-preview-sample] [data-message-id]').boundingBox();
    await preview.waitForTimeout(500);
    const second=await preview.locator('[data-chat-preview-sample] [data-message-id]').boundingBox();
    if(!first||!second||Math.abs(first.x-second.x)>1)failures.push('danmaku sample preview moves');
    if(process.env.MODES_PROOF_DIR!==undefined&&process.env.MODES_PROOF_DIR!=='')await preview.screenshot({path:process.env.MODES_PROOF_DIR+'/danmaku-preview.png'});
    if(!visible)failures.push('danmaku sample preview is outside the preview viewport');
  }finally{await preview.close();}
  // Exercise actual mode switching in a narrow OBS source and fast
  // danmaku expiry. A large configured width must still fit the source.
  const narrow=await browser.newPage({viewport:{width:320,height:300},serviceWorkers:'block'});
  try{
    await narrow.goto(base+'?settings=false');
    await narrow.locator('.chat-message-viewport').waitFor({state:'attached'});
    for(const mode of ['vertical','horizontal','flow','bubble','comic','danmaku']){
      await narrow.evaluate(async mode=>{
        const {useSettingsStore}=await import('/stores/settingsStore.ts');
        useSettingsStore.getState().actions.setSettings(s=>({...s,chatMode:mode,dimensionPreset:'custom',customMessageWidth:400,
          animateScribble:false,entryAnimation:'none',exitAnimation:'none',hideAfter:0,animationSpeed:4,
          opacity:1,exitEdgeFade:0,sketchyEmotes:false,sketchyBadges:false}));
        window.dispatchEvent(new CustomEvent('fixture-chat',{detail:Array.from({length:5},(_,i)=>({
          id:mode+'-narrow-'+i,username:'Narrow',color:'#ef512a',content:'A longer line that must wrap to the actual available chat viewport.',
          message:'A longer line that must wrap to the actual available chat viewport.',badges:null,timestamp:i,
        }))}));
      },mode);
      await narrow.waitForTimeout(700);
      const geometry=await narrow.evaluate(()=>{
        const v=document.querySelector('.chat-message-viewport');const r=v.getBoundingClientRect();
        const visible=[...v.querySelectorAll('[data-message-id]')].filter(e=>{const m=e.getBoundingClientRect();return getComputedStyle(e).visibility!=='hidden'&&m.right>r.left&&m.left<r.right&&m.bottom>r.top&&m.top<r.bottom;});
        return {width:r.width,scroll:[v.scrollLeft,v.scrollTop],visible:visible.map(e=>({id:e.dataset.messageId,width:e.getBoundingClientRect().width})),overflow:getComputedStyle(v).overflow};
      });
      console.log('narrow',mode,JSON.stringify(geometry));
      assert.ok(geometry.visible.length>0,mode+' narrow visible');
      assert.ok(geometry.visible.every(e=>e.width<=geometry.width+1),mode+' narrow width');
      assert.deepEqual(geometry.scroll,[0,0],mode+' no viewport scroll');
      if(mode==='danmaku'){
        await narrow.locator('[data-message-id="danmaku-narrow-0"]').waitFor({state:'detached',timeout:7000});
        assert.ok(await narrow.locator('[data-danmaku-state="flying"]').count()>0,'queued flights continue after expiry');
      }
    }
  }catch(error){failures.push('narrow/mode switch: '+String(error));}finally{await narrow.close();}
  console.log('failures',JSON.stringify(failures));assert.deepEqual(failures,[]);
}finally{await browser?.close();await server.close();}
