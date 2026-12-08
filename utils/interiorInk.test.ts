import { describe, expect, it } from 'vitest';
import { traceInteriorInk, classifyInteriorEdges, chainInteriorEdges } from './interiorInk';
import {repairUncertainEdges} from '../test/fixtures/gpuInteriorInk';

const drawFace = () => {
  const width=64,height=64;
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=5;y<59;y++) for(let x=5;x<59;x++){
    const at=(y*width+x)*4;
    data.set([220,192,159,255],at);
  }
  const line=(x0:number,y0:number,x1:number,y1:number) => {
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
      const at=(y*width+x)*4;
      data.set([20,25,32,255],at);
    }
  };
  line(14,21,25,24);
  line(38,21,49,24);
  line(22,42,43,44);
  return {data,width,height};
};

describe('ScribblyV-style interior ink extraction',()=>{
  it('preserves the exact existing contour chains when classification is separated',()=>{
    const {data,width,height}=drawFace();
    const edges=classifyInteriorEdges(data,width,height);
    expect(chainInteriorEdges(edges,width,height)).toEqual(traceInteriorInk(data,width,height));
  });

  it('repairs only uncertain GPU classifications with the original precision',()=>{
    const {data,width,height}=drawFace();
    const edges=classifyInteriorEdges(data,width,height);
    const candidate=Uint32Array.from(edges);
    for(let i=0;i<candidate.length;i+=7)candidate[i]=3;
    expect(repairUncertainEdges(candidate,data,width,height)).toEqual(edges);
  });

  it('finds multiple internal features even when broad color segmentation yields one silhouette',()=>{
    const {data,width,height}=drawFace();
    const strokes=traceInteriorInk(data,width,height);
    expect(strokes.length).toBeGreaterThanOrEqual(3);
    const all=strokes.flat();
    expect(all.some(([x,y])=>x>=14&&x<=25&&y>=18&&y<=27)).toBe(true);
    expect(all.some(([x,y])=>x>=38&&x<=49&&y>=18&&y<=27)).toBe(true);
    expect(all.some(([x,y])=>x>=22&&x<=44&&y>=39&&y<=47)).toBe(true);
    expect(strokes.every(s=>s.length>=3)).toBe(true);
  });

  it('ignores alpha silhouettes and empty transparent content',()=>{
    const {data,width,height}=drawFace();
    const clean=traceInteriorInk(new Uint8ClampedArray(width*height*4),width,height);
    expect(clean).toEqual([]);
    const strokes=traceInteriorInk(data,width,height);
    expect(strokes.flat().some(([x,y])=>x<=5||x>=58||y<=5||y>=58)).toBe(false);
  });

  it('bounds total points, paths, and input sizes to protect animated overlays',()=>{
    const w=128,h=128;
    const pixels=new Uint8ClampedArray(w*h*4);
    for(let i=0;i<w*h;i++)pixels.set(i%2?[255,255,255,255]:[0,0,0,255],i*4);
    const lines=traceInteriorInk(pixels,w,h);
    expect(lines.length).toBeLessThanOrEqual(36);
    expect(lines.reduce((sum,s)=>sum+s.length,0)).toBeLessThanOrEqual(1500);
    expect(()=>traceInteriorInk(new Uint8ClampedArray(1024*1024*4),1024,1024)).toThrow(/budget/i);
  });
});
