import assert from 'node:assert/strict';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {chromium} from 'playwright';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

const sessions=new Map(),starts=[],stops=[];
let localRelay;
const server=await createServer({
 configFile:false,
 define:{'import.meta.env.VITE_YOUTUBE_API_KEY':JSON.stringify(''),'import.meta.env.VITE_TWITCH_ACCESS_TOKEN':JSON.stringify('')},
 server:{host:'127.0.0.1',port:41886,strictPort:true,hmr:false},
 logLevel:'error',plugins:[react(),tailwindcss(),{
  name:'fixture-provider-boundary',
  async configureServer(vite){
   const {attachSketchyRelay}=await vite.ssrLoadModule('/server/chatbus-relay-vite.ts');
   localRelay=attachSketchyRelay(vite.httpServer,undefined,(room,signal,callbacks)=>{
    starts.push(room.key);sessions.set(room.key,{room,signal,callbacks});
    callbacks.onStateChange('connected');
    return Promise.resolve({close(){stops.push(room.key);sessions.delete(room.key);}});
   });
   vite.middlewares.use((req,res,next)=>{if(!localRelay.handleStatus(req,res))next();});
  },
 }],
});
let browser;
try{
 await server.listen();
 const base=server.resolvedUrls.local[0];
 const status=await globalThis.fetch(new URL('/api/chatbus/status',base)).then(r=>r.json());
 assert.deepEqual(status.platforms,['kick','youtube','tiktok']);
 // Cross-origin upgrades must fail, even from a local socket.
 const denied=new WebSocket(base.replace('http:','ws:')+'api/chatbus/live',{origin:'https://untrusted.example'});
 denied.on('error',()=>{});
 const [,response]=await once(denied,'unexpected-response');
 assert.equal(response.statusCode,403);
 denied.terminate();
 browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const errors=[];
 const open=async(query)=>{
  const page=await browser.newPage({viewport:{width:900,height:680},serviceWorkers:'block'});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.goto(base+'?settings=false&'+query);
  await page.locator('.chat-message-viewport').waitFor({state:'attached'});
  await page.locator('[data-connection-status]').getByText(/Connected/).waitFor({timeout:15000});
  return page;
 };
 const a=await open('platform=tiktok&channel=Ink.Paper');
 const b=await open('platform=tiktok&channel=ink.paper');
 const y=await open('platform=youtube&video=AbCdEfGhI12');
 assert.deepEqual(starts,['tiktok:ink.paper','youtube:AbCdEfGhI12']);
 assert.equal(sessions.get('youtube:AbCdEfGhI12').room.spec.transport,'innertube');
 function send(key,id){
  const {room,callbacks}=sessions.get(key);
  const platform=room.spec.platform;
  const channelName=key.split(':')[1];
  callbacks.onEvent({id,platform,type:'message',channelName,timestamp:Date.now(),origin:'live',
   message:{id,platform,channelName,timestamp:Date.now(),text:'Shared relay proof',fragments:[{type:'text',text:'Shared relay proof'}],user:{platform,id:'u1',username:'Ink'}}});
 }
 send('tiktok:ink.paper','tik-proof');
 send('youtube:AbCdEfGhI12','yt-proof');
 await a.locator('[data-message-id="tik-proof"]').waitFor();
 await b.locator('[data-message-id="tik-proof"]').waitFor();
 await y.locator('[data-message-id="yt-proof"]').waitFor();
 assert.equal(await y.locator('[data-message-id="tik-proof"]').count(),0);
 await a.close();await delay(200);
 assert.ok(sessions.has('tiktok:ink.paper'),'second subscriber retains session');
 send('tiktok:ink.paper','still-live');
 await b.locator('[data-message-id="still-live"]').waitFor();
 await b.close();await y.close();
 for(let i=0;i<100&&sessions.size;i++)await delay(30);
 assert.equal(sessions.size,0);
 assert.deepEqual(stops.sort(),starts.sort());
 assert.deepEqual(errors,[]);
 console.log('Actual HTTP/WebSocket relay, real Chromium sources, canonical TikTok room sharing, public YouTube routing, cross-origin rejection and last-subscriber cleanup passed.');
}finally{
 await browser?.close();localRelay?.close();await server.close();
}
