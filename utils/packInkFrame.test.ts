import { afterEach, describe, expect, it, vi } from 'vitest';
import { packInkFrame } from './packInkFrame';

describe('finished frame storage',()=>{
  afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

  it('encodes finished drawings asynchronously without a synchronous PNG data URL',async()=>{
    vi.stubGlobal('Image',class {
      onload:(()=>void)|null=null;
      onerror:(()=>void)|null=null;
      set src(_value:string){queueMicrotask(()=>this.onload?.());}
    });
    const drawImage=vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype as unknown as {getContext:(contextId:'2d')=>CanvasRenderingContext2D|null},'getContext').mockReturnValue({drawImage} as unknown as CanvasRenderingContext2D);
    const encode=vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback=>{
      queueMicrotask(()=>{callback(new Blob([new Uint8Array([1,2,3])],{type:'image/png'}));});
    });
    const sync=vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockReturnValue('data:image/png;base64,old');
    expect(await packInkFrame('data:image/svg+xml,test',36,24)).toBe('data:image/png;base64,AQID');
    expect(encode).toHaveBeenCalledOnce();
    expect(sync).not.toHaveBeenCalled();
    expect(drawImage).toHaveBeenCalledWith(expect.anything(),0,0,72,48);
  });
});
