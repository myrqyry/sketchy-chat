/* global window, document, CustomEvent */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const server=await createServer({server:{host:'127.0.0.1',port:41884,strictPort:true,hmr:false},logLevel:'error',plugins:[{
  name:'fixture-chat-transport',enforce:'pre',
  resolveId(id){if(id==='./hooks/useSketchyChat')return resolve('test/fixtures/chat-mode-transport.ts');},
}]});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:420,height:680},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const catalog={badges:[{tooltip:'Chatterino supporter',image1:'https://cdn.example.test/chatterino.svg',users:['42']}]};
  let catalogCalls=0;
  await page.route('https://api.chatterino.com/badges',route=>{catalogCalls++;return route.fulfill({json:catalog,headers:{'access-control-allow-origin':'*'}});});
  await page.route('https://cdn.example.test/chatterino.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" fill="orange"/></svg>'}));
  await page.route('https://**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='api.chatterino.com'||u.hostname==='cdn.example.test')return route.fallback();
    return route.fulfill({status:404,body:'{}',headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto(server.resolvedUrls.local[0]+'?settings=false');
  await page.locator('.chat-message-viewport').waitFor({state:'attached'});
  await page.evaluate(async()=>{
    const {useSettingsStore}=await import('/stores/settingsStore.ts');
    const {toSketchyChatMessage}=await import('/utils/chatbusAdapter.ts');
    const {getViewerBadges}=await import('/utils/viewerBadges.ts');
    const store=useSettingsStore.getState();
    const settings={...store.settings,chatMode:'vertical',dimensionPreset:'custom',customMessageWidth:330,entryAnimation:'none',exitAnimation:'none',animateScribble:false,sketchyEmotes:false,sketchyBadges:false,sevenTVPaintsEnabled:true,hideAfter:0,channel:''};
    store.actions.replaceSettings(settings);
    const badges=await getViewerBadges('42','Ink');
    await getViewerBadges('43','Paper');
    const normalized={id:'provider-proof',platform:'twitch',channelId:'1',channelName:'test',timestamp:1,user:{platform:'twitch',id:'42',username:'Ink',badges},
      text:'Hello chat',fragments:[{type:'text',text:'Hello chat'}],reply:{parentDisplayName:'Paper',parentMessageBody:'<b>earlier</b>'},
      traits:{firstMessage:true,highlighted:true,customRewardId:'reward-1'}};
    const messages=[toSketchyChatMessage(normalized,settings,{}),toSketchyChatMessage({...normalized,id:'plain',reply:undefined,traits:undefined,user:{...normalized.user,badges:[]}},settings,{})];
    const kick={...normalized,id:'kick-proof',platform:'kick',reply:undefined,traits:undefined,user:{platform:'kick',id:'8',username:'Kick',
      namePaint:{id:'paint',provider:'7tv',layers:[{kind:'solid',color:0xffcb502a,opacity:1}]},
      badges:[{id:'moderator',provider:'kick',scope:'native',title:'Moderator',images:[],svgBody:'<path d="M1 1H19V19Z" fill="#fff"/>'}],
      badgeRefs:[{provider:'kick',id:'moderator'},{provider:'kick',id:'sub_gifter',version:'25'}]}};
    const youtube={...normalized,id:'youtube-proof',platform:'youtube',reply:undefined,traits:undefined,user:{platform:'youtube',id:'9',username:'YouTube',badgeRefs:[{provider:'youtube',id:'member'}]}};
    messages.push(toSketchyChatMessage(kick,settings,{}),toSketchyChatMessage(youtube,settings,{}));
    window.dispatchEvent(new CustomEvent('fixture-chat',{detail:messages}));
  });
  const enriched=page.locator('[data-message-id="provider-proof"]');
  await enriched.getByAltText('Chatterino supporter').waitFor();
  await page.waitForFunction(()=>{const img=document.querySelector('[data-message-id="provider-proof"] img[alt="Chatterino supporter"]');return img?.complete&&img.naturalWidth>0;});
  assert.equal(await enriched.locator('[data-message-reply]').textContent(),'↳ @Paper: <b>earlier</b>');
  assert.equal(await enriched.locator('[data-message-reply] b').count(),0);
  for(const label of ['First chat','Highlighted','Reward'])await enriched.getByText(label,{exact:true}).waitFor();
  const plain=page.locator('[data-message-id="plain"]');
  await plain.waitFor();
  assert.equal(await plain.locator('[data-message-reply],[data-message-traits]').count(),0);
  const kick=page.locator('[data-message-id="kick-proof"]');
  await kick.getByAltText('Moderator').waitFor({state:'attached'});
  assert.match(await kick.getByAltText('Moderator').getAttribute('src'),/^data:image\/svg\+xml,/);
  assert.equal(await kick.getByText('MOD',{exact:true}).count(),0);
  await kick.getByText('GIFT 25',{exact:true}).waitFor({state:'attached'});
  await kick.locator('[data-name-paint="true"]').waitFor({state:'attached'});
  await page.locator('[data-message-id="youtube-proof"]').getByText('MEMBER',{exact:true}).waitFor({state:'attached'});
  assert.equal(catalogCalls,1);
  assert.deepEqual(errors,[]);
  console.log('Normalized provider metadata renders as literal text in compact chat; Chatterino badge loads and shares one catalog request.');
}finally{await browser?.close();await server.close();}
