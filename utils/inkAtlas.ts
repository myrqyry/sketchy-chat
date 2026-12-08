import type {InkAtlas,InkAtlasTile,InkAtlasPage} from '../types';
import {loadInkImage,encodeInkCanvas} from './packInkFrame';

export interface InkDrawing {dataUrl:string;width:number;height:number}
interface InkLayout {width:number;height:number;tiles:Omit<InkAtlasTile,'page'>[]}
type PageEncoder=(drawings:readonly InkDrawing[],layout:InkLayout)=>Promise<string>;
const MAX_SIDE=2048;
const GUTTER=2;
const PAGE_FRAMES=32;
const PAGE_MARKUP_BYTES=8*1024*1024;

export function layoutInkAtlas(drawings:readonly Pick<InkDrawing,'width'|'height'>[]):InkLayout{
  if(drawings.length===0)throw new Error('Empty ink atlas page');
  const dimensions=drawings.map(({width,height})=>({width:Math.ceil(width*2),height:Math.ceil(height*2)}));
  const cellW=Math.max(...dimensions.map(d=>d.width))+2*GUTTER;
  const cellH=Math.max(...dimensions.map(d=>d.height))+2*GUTTER;
  const maxCols=Math.floor(MAX_SIDE/cellW),maxRows=Math.floor(MAX_SIDE/cellH);
  if(maxCols*maxRows<drawings.length)throw new Error('Ink atlas page exceeds texture bounds');
  const cols=Math.min(maxCols,drawings.length,Math.max(Math.ceil(drawings.length/maxRows),Math.ceil(Math.sqrt(drawings.length*cellH/cellW))));
  const rows=Math.ceil(drawings.length/cols);
  return {width:cols*cellW,height:rows*cellH,tiles:dimensions.map((dim,i)=>({
    x:i%cols*cellW+GUTTER,y:Math.floor(i/cols)*cellH+GUTTER,...dim,
  }))};
}

/** Rasterize each independent drawing at its own origin, then copy it to
 * one lossless page. Rendering the full SVG sheet at translated coordinates
 * changed a few antialias samples in Chromium; origin-local rasterization
 * preserves the original ink pixels without a PNG encode/decode per tile. */
export async function packInkAtlasPage(drawings:readonly InkDrawing[],layout:InkLayout):Promise<string>{
  const canvas=document.createElement('canvas');
  canvas.width=layout.width;canvas.height=layout.height;
  const context=canvas.getContext('2d');
  if(context===null)throw new Error('No atlas canvas');
  const scratch=document.createElement('canvas');
  const local=scratch.getContext('2d');
  if(local===null)throw new Error('No ink tile canvas');
  for(let start=0;start<drawings.length;start+=4){
    const images=await Promise.all(drawings.slice(start,start+4).map(drawing=>loadInkImage(drawing.dataUrl)));
    for(let offset=0;offset<images.length;offset++){
      const tile=layout.tiles[start+offset];
      scratch.width=tile.width;scratch.height=tile.height;
      local.drawImage(images[offset],0,0,tile.width,tile.height);
      context.drawImage(scratch,tile.x,tile.y);
    }
  }
  return encodeInkCanvas(canvas);
}

export function createInkAtlasBuilder(encode:PageEncoder=packInkAtlasPage,pageFrames=PAGE_FRAMES){
  const pages:InkAtlasPage[]=[];
  const frames:InkAtlasTile[]=[];
  const reused=new WeakMap<InkDrawing,InkAtlasTile>();
  let pending:{drawing:InkDrawing;tile:InkAtlasTile}[]=[];
  let pendingBytes=0;
  async function flush(){
    if(pending.length===0)return;
    const drawings=pending.map(entry=>entry.drawing);
    const layout=layoutInkAtlas(drawings);
    const dataUrl=await encode(drawings,layout);
    const page=pages.length;
    pages.push({dataUrl,width:layout.width,height:layout.height});
    pending.forEach((entry,i)=>Object.assign(entry.tile,layout.tiles[i],{page}));
    pending=[];pendingBytes=0;
  }
  return {
    async append(drawing:InkDrawing):Promise<InkAtlasTile>{
      const existing=reused.get(drawing);
      if(existing!==undefined){frames.push(existing);return existing;}
      if(pending.length>0){
        let fits=true;
        try{layoutInkAtlas([...pending.map(entry=>entry.drawing),drawing]);}
        catch{fits=false;}
        if(!fits||pending.length>=pageFrames||pendingBytes+drawing.dataUrl.length>PAGE_MARKUP_BYTES)await flush();
      }
      const tile:InkAtlasTile={page:pages.length,x:0,y:0,width:0,height:0};
      reused.set(drawing,tile);
      pending.push({drawing,tile});frames.push(tile);pendingBytes+=drawing.dataUrl.length;
      if(pending.length>=pageFrames)await flush();
      return tile;
    },
    async finish():Promise<InkAtlas>{await flush();return {pages,frames};},
  };
}
