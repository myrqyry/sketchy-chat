import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Buffer } from 'node:buffer';
import { WebSocketServer } from 'ws';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const fixture = new WebSocketServer({host:'127.0.0.1',port:0});
await once(fixture,'listening');
const channelId='UC1234567890123456789012',videoId='AbCdEfGhI12';
const hash=value=>createHash('sha256').update(value).digest('base64');
const password='local-fixture-only';
let peer;
let subscribed=false;
fixture.on('connection',ws=>{
  peer=ws;
  const info={name:'fixture',version:'1.0.7',source:'websocketServer'};
  ws.on('message',raw=>{
    const payload=Array.isArray(raw)?Buffer.concat(raw):Buffer.isBuffer(raw)?raw:Buffer.from(raw);
    const req=JSON.parse(payload.toString('utf8'));
    const reply=(data,status='ok')=>ws.send(JSON.stringify({id:req.id,status,...data}));
    if(req.request==='Authenticate')reply({},req.authentication===hash(hash(password+'salt')+'challenge')?'ok':'error');
    else if(req.request==='GetInfo')reply({info});
    else if(req.request==='GetEvents')reply({events:{}});
    else if(req.request==='GetBroadcaster')reply({platforms:{youtube:{broadcastUserName:'Fixture Channel',broadcastUserId:channelId}},connected:['youtube'],disconnected:[]});
    else if(req.request==='Subscribe'){subscribed=true;reply({events:req.events});}
    else reply({},'error');
  });
  ws.send(JSON.stringify({request:'Hello',info,authentication:{salt:'salt',challenge:'challenge'}}));
});
const old=process.env.SKETCHY_STREAMERBOT_CONFIG;
process.env.SKETCHY_STREAMERBOT_CONFIG=JSON.stringify({platform:'youtube',channelName:'Fixture Channel',channelId,videoId,password,url:'ws://127.0.0.1:'+fixture.address().port});
let server,browser;
try{
  server=await createServer({server:{host:'127.0.0.1',port:41987,strictPort:true,hmr:false},logLevel:'error'});
  await server.listen();
  const base=server.resolvedUrls.local[0];
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1000,height:650},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base+'?platform=youtube&video='+videoId+'&settings=false');
  await page.locator('.chat-message-viewport').waitFor({state:'attached',timeout:15000});
  for(let i=0;i<200&&!subscribed;i++)await delay(50);
  assert.ok(subscribed,'actual Vite host authenticated and subscribed');
  assert.equal(fixture.clients.size,1);
  const send=(id,isTest,broadcastId=videoId)=>peer.send(JSON.stringify({event:{source:'YouTube',type:'Message'},
    timeStamp:'2026-01-02T03:04:05Z',data:{eventId:id,isTest,message:'Stream relay proof',user:{id:'u1',login:'alice',name:'Alice'},broadcast:{id:broadcastId,channelId,liveChatId:'chat'}}}));
  send('wrong',false,'abcdefghI12');send('test',true);send('unknown',undefined);send('relay-proof',false);send('relay-proof',false);
  await page.locator('[data-message-id="relay-proof"]').waitFor({state:'visible',timeout:10000});
  assert.equal(await page.locator('[data-message-id="relay-proof"]').count(),1);
  assert.equal(await page.locator('[data-message-id="wrong"],[data-message-id="test"],[data-message-id="unknown"]').count(),0);
  assert.match(await page.locator('[data-message-id="relay-proof"]').innerText(),/Stream relay proof/);
  assert.deepEqual(errors,[]);
  await page.close();
  for(let i=0;i<100&&fixture.clients.size;i++)await delay(30);
  assert.equal(fixture.clients.size,0,'last browser closed upstream');
  const editor=await browser.newPage({viewport:{width:1100,height:700},serviceWorkers:'block'});
  await editor.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await editor.goto(base+'?platform=youtube&video='+videoId+'&settings=true');
  await editor.locator('[data-streamerbot-room]').waitFor({state:'visible',timeout:10000});
  await editor.close();
  console.log('Verified actual Sketchy Chat browser, configured room indicator, rendered normalized message, duplicate/test/wrong-room filtering and upstream teardown.');
}finally{
  await browser?.close();
  await server?.close();
  for(const ws of fixture.clients)ws.terminate();
  await new Promise(r=>fixture.close(r));
  if(old===undefined)delete process.env.SKETCHY_STREAMERBOT_CONFIG;else process.env.SKETCHY_STREAMERBOT_CONFIG=old;
}
