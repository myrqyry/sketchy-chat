import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {createLocalEmotePlugin} from '../server/emote-vite.ts';
const server=await createServer({configFile:false,plugins:[createLocalEmotePlugin()],server:{host:'127.0.0.1',port:0},logLevel:'error'});
/** @type {import('playwright').Browser|undefined} */
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-features=Vulkan','--use-angle=vulkan']});
  const page=await browser.newPage({serviceWorkers:'block'});
  page.on('pageerror',error=>{console.error(error);});
  page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='info')console.log(msg.text());});
  await page.goto(server.resolvedUrls.local[0]+'test/fixtures/gpu-ink.html');
  await page.waitForFunction(()=>window.gpuInkProof!==undefined||window.gpuInkError!==undefined,{},{timeout:180000});
  const proof=await page.evaluate(()=>({proof:window.gpuInkProof,error:window.gpuInkError}));
  console.log(JSON.stringify(proof,null,2));
  assert.equal(proof.error,undefined);
  assert.ok(proof.proof);
  assert.deepEqual(proof.proof.mismatches,[]);
  for(const batch of Object.values(proof.proof.batches))assert.equal(batch.different,0);
}finally{await browser?.close();await server.close();}
