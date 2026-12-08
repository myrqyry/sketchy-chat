import { extractRasterGeometry, type RasterGeometry, type RasterGeometryReply } from './rasterGeometryCore';
import { traceInteriorInk } from './interiorInk';
import { createConversionQueue } from './conversionQueue';

// At most two dedicated WASM workers, shared by all cold conversions. Frame payloads
// are small; copy only the pixel buffer sent to a worker so detail recovery
// can still use the original bytes without a race or detached array.
const queue=createConversionQueue(2,16);
const idle: Worker[]=[];
let nextId=0;
let retryAfter=0;
let completed=0;
let compatibility=0;

export function getRasterGeometryStats(){return {completed,compatibility};}

async function runWorker(pixels:Uint8ClampedArray|Uint8Array,width:number,height:number):Promise<RasterGeometry>{
  if (Date.now()<retryAfter) throw new Error('Geometry worker temporarily unavailable');
  let worker:Worker;
  try{
    worker=idle.pop() ?? new Worker(new URL('./rasterGeometry.worker.ts',import.meta.url),{type:'module'});
  }catch(error){
    retryAfter=Date.now()+30_000;
    throw error;
  }
  const id=++nextId;
  return new Promise<RasterGeometry>((resolve,reject)=>{
    let settled=false;
    const finish=(result?:RasterGeometry,error?:Error)=>{
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      worker.onmessage=null;
      worker.onerror=null;
      worker.onmessageerror=null;
      if(result!==undefined){
        completed++;
        idle.push(worker);
        resolve(result);
      }else{
        worker.terminate();
        retryAfter=Date.now()+30_000;
        reject(error??new Error('Geometry worker failed'));
      }
    };
    const timer=setTimeout(()=>{finish(undefined,new Error('Geometry worker timed out'));},5000);
    worker.onmessage=({data}:MessageEvent<RasterGeometryReply>)=>{
      if(data.id!==id)return;
      finish(data.result,data.result===undefined?new Error(data.error??'Missing geometry'):undefined);
    };
    worker.onerror=()=>{finish(undefined,new Error('Geometry worker failed'));};
    worker.onmessageerror=()=>{finish(undefined,new Error('Invalid geometry worker reply'));};
    try{
      const copy=new Uint8Array(pixels);
      worker.postMessage({id,pixels:copy,width,height},[copy.buffer]);
    }catch(error){finish(undefined,new Error(String(error)));}
  });
}

export async function traceRasterGeometry(pixels:Uint8ClampedArray|Uint8Array,width:number,height:number):Promise<RasterGeometry>{
  if(typeof Worker!=='undefined' && Date.now()>=retryAfter){
    const task=queue.submit(()=>runWorker(pixels,width,height));
    if(task!==null){
      try{return await task;}
      catch { /* Identical extraction on browsers without a working worker. */ }
    }
  }
  compatibility++;
  try{return await extractRasterGeometry(pixels,width,height);}
  catch{
    // A failed WASM initialization must not prevent existing detail recovery.
    return {svg:null,strokes:width<=256&&height<=256?traceInteriorInk(pixels,width,height):[]};
  }
}
