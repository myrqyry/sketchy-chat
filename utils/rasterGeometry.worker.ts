import { extractRasterGeometry, type RasterGeometryJob, type RasterGeometryReply } from './rasterGeometryCore';

const scope = globalThis as unknown as {
  onmessage: ((event:MessageEvent<RasterGeometryJob>)=>void) | null;
  postMessage: (reply:RasterGeometryReply)=>void;
};

scope.onmessage=({data})=>{
  void extractRasterGeometry(data.pixels,data.width,data.height).then(
    result=>{scope.postMessage({id:data.id,result});},
    (error:unknown)=>{scope.postMessage({id:data.id,error:String(error)});},
  );
};
