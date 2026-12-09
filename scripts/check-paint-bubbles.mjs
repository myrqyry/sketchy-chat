import assert from 'node:assert/strict';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/vite';
import {chromium} from 'playwright';
const server=await createServer({configFile:false,plugins:[tailwindcss()],server:{host:'127.0.0.1',port:0},logLevel:'error'});
/** @type {import('playwright').Browser|undefined} */
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:900,height:600},deviceScaleFactor:1,serviceWorkers:'block'});
  /** @type {string[]} */
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);});
  await page.goto(server.resolvedUrls.local[0]+'test/fixtures/paint-bubbles.html');
  await page.waitForFunction(()=>document.querySelectorAll('[data-outline-paint]').length>=2);
  // Keep actual danmaku message/renderer selection, but freeze travel for
  // independent section screenshots instead of sampling overlapping messages.
  await page.waitForFunction(()=>{
    const hosts=[...document.querySelectorAll('[data-proof$="painted"] [data-bubble-paint]')];
    return hosts.length===2&&hosts.every(host=>{
      const parent=host.parentElement;
      const svg=parent?.querySelector('svg:has([data-outline-paint])');
      if(!svg)return false;
      const box=host.getBoundingClientRect(),ink=svg.getBoundingClientRect();
      return Math.abs(box.width-ink.width)<1.5&&Math.abs(box.height-ink.height)<1.5&&Math.abs(box.x-ink.x)<1&&Math.abs(box.y-ink.y)<1;
    });
  });
  await page.waitForTimeout(150);
  if(process.env.PAINT_PROOF_SCREENSHOT!==undefined && process.env.PAINT_PROOF_SCREENSHOT!=="")await page.screenshot({path:process.env.PAINT_PROOF_SCREENSHOT});
  // Isolate ink pixels so a painted username cannot satisfy the outline check.
  await page.addStyleTag({content:'[data-name-paint], [data-bubble-paint] {visibility:hidden !important;}'});

  /** @param {string} section */
  const measure=async section=>{
    const host=page.locator('[data-proof="'+section+'"]');
    const pixels=await host.screenshot();
    return page.evaluate(async base64=>{
      const image=new window.Image();image.src='data:image/png;base64,'+base64;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(ctx===null)throw new Error('No screenshot readback');
      ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let pink=0,blue=0,orange=0,green=0;
      for(let i=0;i<data.length;i+=4){
        const r=data[i],g=data[i+1],b=data[i+2];
        if(r>230&&g<35&&b>50&&b<140)pink++;
        if(r<30&&g>175&&b>230)blue++;
        if(Math.abs(r-239)<3&&Math.abs(g-81)<3&&Math.abs(b-42)<3)orange++;
        if(r<25&&g>200&&b>75&&b<130)green++;
      }
      return {pink,blue,orange,green};
    },pixels.toString('base64'));
  };
  for(const mode of ['vertical','danmaku']){
    const painted=await measure(mode+' painted'),solid=await measure(mode+' user color');
    console.log(mode,JSON.stringify({painted,solid}));
    assert.ok(painted.pink>40&&painted.blue>40,mode+' rendered both ends of gradient');
    assert.ok(solid.orange>40,mode+' rendered exact user color');
    const wash=page.locator('[data-proof="'+mode+' painted"] [data-bubble-paint-wash]');
    assert.equal(await wash.evaluate(e=>getComputedStyle(e).filter),'blur(12px)');
  }
  await page.getByRole('button',{name:'Replace paint'}).click();
  for(const mode of ['vertical','danmaku']){
    const colors=await measure(mode+' painted');
    assert.ok(colors.green>40&&colors.blue===0,mode+' updates outline paint');
  }
  await page.getByRole('button',{name:'Disable paint'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('[data-outline-paint]').length===0);
  for(const mode of ['vertical','danmaku'])assert.ok((await measure(mode+' painted')).orange>40,mode+' returns to user color');
  assert.deepEqual(errors,[]);
  console.log('PAINT_BUBBLES_BROWSER_PASS');
}finally{await browser?.close();await server.close();}
