/* global window, localStorage */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const server = await createServer({
  server:{host:'127.0.0.1',port:41881,strictPort:true,hmr:false},
  logLevel:'error',
  plugins:[{name:'fixture-chat-transport',enforce:'pre',resolveId(id){
    if(id==='./hooks/useSketchyChat')return resolve('test/fixtures/chat-mode-transport.ts');
  }}],
});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    localStorage.setItem('scribble-settings-v2',JSON.stringify({fillStyle:'hachure',hachureGap:9,shadowEnabled:false,doodleEnabled:false,customStrokeDash:[11,3,2,3],strokeDashPreset:'custom',sketchyEmotes:false,sketchyBadges:false,autoHighlightUsers:false,autoHighlightEmotes:false,animateScribble:false}));
  });
  await page.goto('http://127.0.0.1:41881/?settings=true');
  const choose=async(control,label)=>{
    await control.click();
    await page.getByRole('option',{name:label,exact:true}).click();
  };
  const tab=async name=>page.getByRole('button',{name,exact:true}).click();
  const slider=name=>page.getByRole('slider',{name});
  const checkbox=name=>page.getByRole('checkbox',{name,exact:true});
  const absent=async loc=>assert.equal(await loc.count(),0);
  await page.locator('[data-basic-group="chat-mode"]').waitFor();
  await absent(page.getByText('Noto Vector Ink',{exact:true}));
  await slider('Emote size').waitFor();
  await slider('Badge size').waitFor();
  await choose(page.locator('[data-basic-group="chat-mode"]').getByRole('combobox'),'Danmaku');
  await absent(slider(/^Exit Edge Fade/));
  await tab('Sketch Style');
  await choose(page.locator('#fill-style'),'Solid');
  await absent(slider(/^Hachure Gap/));
  await absent(slider(/^Fill Weight/));
  await choose(page.locator('#fill-style'),'Dots');
  await slider(/^Hachure Gap/).waitFor();
  await absent(slider(/^Hachure Angle/));
  await choose(page.locator('#fill-style'),'Hachure (Lines)');
  assert.equal(await slider(/^Hachure Gap/).getAttribute('aria-valuenow'),'9');
  await page.getByRole('button',{name:'Stroke dash Solid',exact:true}).click();
  await absent(slider(/^Stroke Line Dash Offset/));
  await page.getByRole('button',{name:'Stroke dash Custom',exact:true}).click();
  await page.getByRole('button',{name:'Remove dash segment 11',exact:true}).waitFor();
  await tab('Animations');
  await absent(slider(/^Ink Boil Intensity/));
  await slider('Animation Speed').waitFor();
  await checkbox('Animate ink').click();
  await slider(/^Ink Boil Intensity/).waitFor();
  await tab('Triggers');
  await absent(page.getByText('Annotation Style',{exact:true}));
  await checkbox('Auto-highlight @mentions').click();
  await page.locator('#annotation-style').waitFor();
  await page.locator('#visual-effect').click(); await page.getByRole('option',{name:/Bracket/}).click();
  await page.locator('#bracket-layout').waitFor();
  await page.locator('#visual-effect').click(); await page.getByRole('option',{name:/Circle/}).click();
  await absent(page.locator('#bracket-layout'));
  await tab('SVG Lab');
  await page.getByRole('button',{name:'Original',exact:true}).click();
  await absent(page.getByRole('combobox',{name:'Fill style',exact:true}));
  await page.getByRole('spinbutton',{name:'Icon size (px)'}).waitFor();
  await page.getByRole('button',{name:'Rough',exact:true}).click();
  await page.getByRole('combobox',{name:'Fill style',exact:true}).waitFor();
  await tab('Premium');
  await absent(checkbox('Doodles'));
  await absent(checkbox('Entry Animation'));
  await checkbox('Fill').click();
  await absent(slider(/^Speed:/));
  await page.getByRole('button',{name:'Cycle fill',exact:true}).click();
  await slider(/^Speed:/).waitFor();
  // A real paper path now points at the generated gradient, not a parent
  // overridden by a solid child fill.
  await page.locator('[data-role="base"] > path[fill^="url(#premium-grad-"]').first().waitFor({state:'attached'});
  assert.deepEqual(errors,[]);
  await page.close();
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await mobile.goto('http://127.0.0.1:41881/?settings=true');
  await mobile.getByRole('button',{name:'Sketch Style',exact:true}).tap();
  await mobile.locator('#fill-style').tap();
  await mobile.getByRole('option',{name:'Solid',exact:true}).tap();
  assert.equal(await mobile.getByRole('slider',{name:/^Hachure Gap/}).count(),0);
  await mobile.close();
  console.log('All six settings menus, retained fill/dash values, gradient paper, and compact touch interaction passed.');
}finally{await browser?.close();await server.close();}
