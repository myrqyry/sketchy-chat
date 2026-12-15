/* global document, Image, DOMParser */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const server=await createServer({server:{host:'127.0.0.1',port:41890,strictPort:true,hmr:false},logLevel:'error'});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({executablePath:process.env.BROWSER_BIN??'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:800,height:480},serviceWorkers:'block'});
 await page.goto(server.resolvedUrls.local[0]+'?settings=false');
 const proof=await page.evaluate(async()=>{
  const {prepareRasterForTrace,convertToSketchySvg}=await import('/utils/sketchyConverter.ts');
  const {traceRasterGeometry}=await import('/utils/rasterGeometry.ts');
  const c=document.createElement('canvas');c.width=112;c.height=112;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#edbc76';ctx.fillRect(12,12,88,88);
  ctx.fillStyle='#764b37';ctx.fillRect(16,16,80,8);
  ctx.fillStyle='#242134';ctx.fillRect(31,40,3,12);ctx.fillRect(77,40,3,12);ctx.fillRect(44,74,24,3);
  ctx.fillStyle='#e03270';ctx.fillRect(25,62,7,3);ctx.fillRect(80,62,7,3);
  ctx.fillStyle='#ffffff';ctx.fillRect(32,40,1,3);ctx.fillRect(78,40,1,3);
  const source=ctx.getImageData(0,0,112,112);
  const prepared=await prepareRasterForTrace(source,36,'height');
  const [geometry,rendered]=await Promise.all([traceRasterGeometry(prepared.inkPixels,prepared.traceWidth,prepared.traceHeight),convertToSketchySvg(source,{size:36,sizeFit:'height',vectorStyle:'noto',roughness:1.4,strokeWidth:1.2})]);
  const doc=new DOMParser().parseFromString(geometry.svg??'','image/svg+xml');
  const shapes=[...doc.querySelectorAll('path[d]')].map(p=>p.getAttribute('fill'));
  // Count pixels retaining the original eye pigment, not just number of paths.
  let eyePixels=0;
  for(let i=0;i<prepared.inkPixels.length;i+=4){
   const p=prepared.inkPixels;
   if(p[i]===36&&p[i+1]===33&&p[i+2]===52&&p[i+3]===255)eyePixels++;
  }
  // Qualify the actual final rough drawing at its own display size.
  const inkImage=new Image();inkImage.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(rendered.svg);await inkImage.decode();
  const raster=document.createElement('canvas');raster.width=rendered.width;raster.height=rendered.height;
  const inkContext=raster.getContext('2d',{willReadFrequently:true});
  inkContext.drawImage(inkImage,0,0);
  const rgba=inkContext.getImageData(0,0,raster.width,raster.height).data;
  let pink=0,dark=0;
  for(let i=0;i<rgba.length;i+=4){
   const [r,g,b,a]=rgba.subarray(i,i+4);
   if(a<160)continue;
   if(r>150&&r>g*1.8&&b>g*1.5)pink++;
   if(r<90&&g<90&&b<110)dark++;
  }
  const panel=document.createElement('div');panel.style.cssText='position:fixed;inset:0;background:#ece5d6;display:flex;align-items:center;justify-content:center;gap:48px;padding:30px;color:#252030;z-index:99999';
  for(const [label,src] of [['Source',c.toDataURL()],['Ink','data:image/svg+xml;charset=utf-8,'+encodeURIComponent(rendered.svg)]]){
   const block=document.createElement('div');block.textContent=label;block.style.cssText='display:grid;gap:16px;text-align:center;font:16px sans-serif';
   const im=document.createElement('img');im.src=src;im.style.cssText='width:144px;height:144px;object-fit:contain';block.append(im);panel.append(block);
  }
  document.body.append(panel);
  return {trace:[prepared.traceWidth,prepared.traceHeight],display:[prepared.width,prepared.height],eyePixels,shapes,interior:geometry.strokes.length,svgLength:rendered.svg.length,detailRescue:rendered.usedDetailRescue===true,pink,dark};
 });
 console.log(JSON.stringify(proof));
 if(process.env.DETAIL_CAPTURE)await page.screenshot({path:process.env.DETAIL_CAPTURE});
 assert.deepEqual(proof.display,[36,36]);
 assert.ok(proof.trace[0]>=96,'detailed source must not be reduced to 48px: '+JSON.stringify(proof));
 assert.ok(proof.eyePixels>=20,'retains high-contrast fine source pigment');
 assert.ok(proof.shapes.length>=3&&proof.svgLength>0,'valid traced geometry');
 assert.equal(proof.detailRescue,true,'a non-sparse but underfit primary trace triggers rescue');
 assert.ok(proof.pink>=4&&proof.dark>=8,'actual displayed ink retains accents and face details: '+JSON.stringify(proof));
}finally{await browser?.close();await server.close();}
