import { afterEach, describe, expect, it, vi } from 'vitest';
import { traceRasterGeometry } from './rasterGeometry';
import { rasterToSVG } from './rasterToSVG';

vi.mock('./rasterToSVG',()=>({
  initVtracer:vi.fn(()=>Promise.resolve()),
  rasterToSVG:vi.fn(()=>'<svg/>'),
}));

describe('raster geometry worker dispatch',()=>{
  afterEach(()=>vi.unstubAllGlobals());

  it('dispatches pixel geometry to a worker without detaching the caller pixels',async()=>{
    let received:Uint8Array|undefined;
    vi.stubGlobal('Worker',class {
      onmessage:((e:{data:unknown})=>void)|null=null;
      onerror=null;
      onmessageerror=null;
      postMessage(job:{id:number;pixels:Uint8Array}, transfer:ArrayBuffer[]){
        received=structuredClone(job.pixels,{transfer});
        queueMicrotask(()=>this.onmessage?.({data:{id:job.id,result:{svg:'<svg/>',strokes:[[[1,2],[3,4]]]}}}));
      }
      terminate(){return undefined;}
    });
    const pixels=new Uint8Array(48*48*4).fill(255);
    const result=await traceRasterGeometry(pixels,48,48);
    expect(received?.length).toBe(pixels.length);
    expect(pixels.byteLength).toBe(48*48*4);
    expect(result).toEqual({svg:'<svg/>',strokes:[[[1,2],[3,4]]]});
    expect(rasterToSVG).not.toHaveBeenCalled();
  });
});
