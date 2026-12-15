/* global localStorage, document */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';

const server=await createServer({
  define:{'import.meta.env.VITE_TWITCH_ACCESS_TOKEN':JSON.stringify('')},
  server:{host:'127.0.0.1',port:41885,strictPort:true,hmr:false},logLevel:'error',
});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:900,height:680},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const gif=await readFile('test/fixtures/wide-emotes/wide.gif');
  await page.route('https://**/*',route=>{
    if(route.request().url()==='https://media.giphy.com/media/demo/giphy.gif')
      return route.fulfill({body:gif,contentType:'image/gif',headers:{'access-control-allow-origin':'*'}});
    return route.fulfill({status:404,body:'{}',headers:{'access-control-allow-origin':'*'}});
  });
  let irc,connections=0;
  await page.routeWebSocket('**/*',async ws=>{
    if(ws.url().includes('irc-ws.chat.twitch.tv'))throw Error('IRC route precedence unexpected');
    await ws.close();
  });
  // Register the narrower IRC route after the catch-all.
  await page.routeWebSocket(/irc-ws\.chat\.twitch\.tv/,ws=>{
    irc=ws;connections++;
    ws.onMessage(data=>{
      const msg=String(data);
      if(msg.startsWith('NICK ')){
        const nick=msg.trim().slice(5);
        ws.send(':tmi.twitch.tv 001 '+nick+' :Welcome\r\n:tmi.twitch.tv 376 '+nick+' :End of /MOTD command.\r\n');
      }else if(msg.startsWith('JOIN ')){
        ws.send(':fixture!fixture@fixture.tmi.twitch.tv JOIN #streamer\r\n:tmi.twitch.tv 366 fixture #streamer :End of /NAMES list\r\n');
      }
    });
  });
  await page.addInitScript(()=>{
    localStorage.setItem('scribble-settings-v2',JSON.stringify({chatMode:'vertical',entryAnimation:'none',exitAnimation:'none',animateScribble:false,hideAfter:0,sketchyEmotes:false,sketchyBadges:false,maxMessages:20,sevenTVPaintsEnabled:false}));
  });
  await page.goto(server.resolvedUrls.local[0]+'?platform=twitch&channel=streamer&settings=false');
  for(let i=0;i<120&&!irc;i++)await page.waitForTimeout(100);
  assert.ok(irc,'real anonymous TMI socket opened');
  await page.waitForTimeout(700);
  const send=line=>irc.send(line+'\r\n');
  send(String.raw`@id=reply-1;room-id=42;user-id=7;display-name=Viewer;first-msg=1;reply-parent-msg-id=p1;reply-parent-display-name=Ink;reply-parent-msg-body=Hi\sthere;gifs=0-2|gif-id|https://media.giphy.com/media/demo/giphy.gif :viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #streamer :GIF`);
  const message=page.locator('[data-message-id="reply-1"]');
  await message.waitFor({timeout:15000});
  assert.equal(await message.locator('[data-message-reply]').textContent(),'↳ @Ink: Hi there');
  await message.getByText('First chat',{exact:true}).waitFor();
  await message.getByAltText('GIF',{exact:true}).waitFor();
  await page.waitForFunction(()=>{const img=document.querySelector('[data-message-id="reply-1"] img[alt="GIF"]');return img?.complete&&img.naturalWidth===120;});
  send('@id=action-1;room-id=42;user-id=7;display-name=Viewer :viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #streamer :\x01ACTION waves\x01');
  const action=page.locator('[data-message-id="action-1"]');
  await action.waitFor();
  assert.equal(await action.count(),1);
  assert.match(await action.locator('.message-content').textContent(),/\*\s*waves/);
  send('@id=cheer-1;room-id=42;user-id=7;display-name=Viewer;bits=100 :viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #streamer :Cheer100');
  await page.locator('[data-message-id="cheer-1"]').waitFor();
  assert.equal(connections,1);
  assert.deepEqual(errors,[]);
  console.log('Actual anonymous TMI socket + Chatbus normalization: reply, first-chat, native GIF, single action row and cheer row passed.');
}finally{await browser?.close();await server.close();}
