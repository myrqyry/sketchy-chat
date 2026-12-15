import assert from 'node:assert/strict';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {chromium} from 'playwright';
import {setTimeout as delay} from 'node:timers/promises';

const starts=[],stops=[];
let callbacks,relay,browser;
const server=await createServer({
 configFile:false,server:{host:'127.0.0.1',port:41889,strictPort:true,hmr:false},
 logLevel:'error',plugins:[react(),tailwindcss(),{
  name:'isolated-native-fixture',enforce:'pre',
  // The actual trusted port is occupied. Add only the fixture origin in
  // this test server's in-memory transform; never modify bridge permissions.
  transform(code,id){
   if(id.split('?')[0].endsWith('/utils/chatterinoSource.ts'))return code.replace("'http://localhost:5219'].includes","'http://localhost:5219','http://127.0.0.1:41889'].includes");
  },
  async configureServer(vite){
   const {attachSketchyRelay}=await vite.ssrLoadModule('/server/chatbus-relay-vite.ts');
   relay=attachSketchyRelay(vite.httpServer,undefined,(room,_signal,cb)=>{
    starts.push(room.key);callbacks=cb;cb.onStateChange('connected');
    return Promise.resolve({close(){stops.push(room.key);}});
   });
   vite.middlewares.use((req,res,next)=>{if(!relay.handleStatus(req,res))next();});
  },
 }],
});
try{
 await server.listen();
 const base=server.resolvedUrls.local[0],origin=new URL(base).origin;
 const endpoint='http://127.0.0.1:5220/events?token='+'a'.repeat(64);
 const event=(id,channel='ink.paper')=>({id,type:'message',origin:'live',platform:'tiktok',channelName:channel,timestamp:Date.now(),
 message:{id,platform:'tiktok',channelName:channel,timestamp:Date.now(),text:'Native scribble proof',fragments:[{type:'text',text:'Native scribble proof'}],user:{platform:'tiktok',username:'Ink'}}});
 browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:900,height:680},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let probes=0,streams=0;
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin)return route.continue();
  // All discovery and SSE traffic is fulfilled inside the browser; no
  // requests are sent to the running Chatterino instance.
  if(url.origin==='http://127.0.0.1:5220'){
   const headers={'access-control-allow-origin':origin,'access-control-allow-private-network':'true','cache-control':'no-store'};
   if(url.pathname==='/discover'){
    probes++;
    assert.equal(url.searchParams.get('channel'),'tiktok:ink.paper');
    return route.fulfill({headers,contentType:'application/json',body:JSON.stringify({service:'chatterino7-v1',version:1,channel:'tiktok:ink.paper',transport:'sse',readOnly:true,endpoint})});
   }
   if(url.pathname==='/events'){
    streams++;
    assert.equal(url.searchParams.get('channel'),'tiktok:ink.paper');
    if(streams===1)return route.fulfill({headers,contentType:'text/event-stream',body:'data: '+JSON.stringify(event('native-proof'))+'\n\ndata: '+JSON.stringify(event('wrong-room','other'))+'\n\n'});
    return route.fulfill({headers,status:503,body:''});
   }
  }
  return route.abort();
 });
 await page.goto(base+'?platform=tiktok&channel=ink.paper&chatProvider=auto&settings=false');
 await page.locator('[data-message-id="native-proof"]').waitFor({timeout:12000});
 assert.equal(starts.length,0,'native owns chat before fallback');
 assert.equal(await page.locator('[data-message-id="wrong-room"]').count(),0);
 for(let i=0;i<240&&!callbacks;i++)await delay(50);
 assert.deepEqual(starts,['tiktok:ink.paper']);
 assert.equal(probes,1,'fallback does not rediscover');
 callbacks.onEvent(event('direct-proof'));
 await page.locator('[data-message-id="direct-proof"]').waitFor({timeout:10000});
 await page.close();
 for(let i=0;i<100&&!stops.length;i++)await delay(30);
 assert.deepEqual(stops,starts);
 assert.deepEqual(errors,[]);
 console.log('Chromium production hook: scoped native SSE, message rendering, native failure then local relay fallback, last-source cleanup passed. Isolated bridge fixture; actual native service untouched.');
}finally{await browser?.close();relay?.close();await server.close();}
