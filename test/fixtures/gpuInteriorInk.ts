/// <reference types="@webgpu/types" />
/** The GPU marks numerically ambiguous cells with 3. Reevaluate just those
 * cells at the reference JS precision, including the original f32 rounding
 * boundaries. This prevents near-equal gradient comparisons changing ink. */
export function repairUncertainEdges(candidate:Uint32Array,pixels:Uint8Array|Uint8ClampedArray,width:number,height:number):Uint8Array {
  if(candidate.length!==width*height || pixels.length!==width*height*4)throw new Error('Invalid edge dimensions');
  const result=new Uint8Array(candidate.length);
  const gray=(i:number)=>Math.fround(0.299*pixels[i*4]+0.587*pixels[i*4+1]+0.114*pixels[i*4+2]);
  const blur=(i:number)=>{
    const x=i%width,y=Math.floor(i/width);
    if(x<1||y<1||x>=width-1||y>=height-1)return 0;
    return Math.fround((gray(i-width-1)+2*gray(i-width)+gray(i-width+1)+
      2*gray(i-1)+4*gray(i)+2*gray(i+1)+gray(i+width-1)+2*gray(i+width)+gray(i+width+1))/16);
  };
  const grad=(i:number):[number,number]=>{
    const x=i%width,y=Math.floor(i/width);
    if(x<2||y<2||x>=width-2||y>=height-2)return [0,0];
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
      if(pixels[(i+dy*width+dx)*4+3]<150)return [0,0];
    const gx=-blur(i-width-1)+blur(i-width+1)-2*blur(i-1)+2*blur(i+1)-blur(i+width-1)+blur(i+width+1);
    const gy=-blur(i-width-1)-2*blur(i-width)-blur(i-width+1)+blur(i+width-1)+2*blur(i+width)+blur(i+width+1);
    return [Math.fround(Math.hypot(gx,gy)),Math.fround(Math.atan2(gy,gx))];
  };
  for(let i=0;i<candidate.length;i++){
    const value=candidate[i];
    if(value<3){result[i]=value;continue;}
    if(width<8||height<8)continue;
    const [mag,angle]=grad(i);
    if(mag<60)continue;
    const a=(angle*180/Math.PI+180)%180;
    const near=a<22.5||a>=157.5?[1,-1]:a<67.5?[1-width,width-1]:a<112.5?[width,-width]:[width+1,-width-1];
    if(mag<grad(i+near[0])[0]||mag<grad(i+near[1])[0])continue;
    result[i]=mag>=140?2:1;
  }
  return result;
}



// The same Canny classification as the CPU reference. Uncertain comparisons
// are marked for precise CPU reevaluation before the shared contour walker.
const shader = `
struct Size { width:u32, height:u32 }
@group(0) @binding(0) var<uniform> size:Size;
@group(0) @binding(1) var<storage,read> rgba:array<u32>;
@group(0) @binding(2) var<storage,read_write> blurred:array<f32>;
@group(0) @binding(3) var<storage,read_write> gradients:array<vec2<f32>>;
@group(0) @binding(4) var<storage,read_write> edges:array<u32>;
fn gray(i:u32)->f32 {
  let p=rgba[i];
  return f32(p&255u)*0.299+f32((p>>8u)&255u)*0.587+f32((p>>16u)&255u)*0.114;
}
@compute @workgroup_size(8,8)
fn blur(@builtin(global_invocation_id) p:vec3<u32>) {
  let w=size.width; let h=size.height; let x=p.x; let y=p.y;
  if(x>=w||y>=h){return;}
  let i=p.z*w*h+y*w+x;
  blurred[i]=0.0;
  if(x==0u||y==0u||x+1u>=w||y+1u>=h){return;}
  blurred[i]=(gray(i-w-1u)+2.0*gray(i-w)+gray(i-w+1u)+
    2.0*gray(i-1u)+4.0*gray(i)+2.0*gray(i+1u)+gray(i+w-1u)+2.0*gray(i+w)+gray(i+w+1u))/16.0;
}
@compute @workgroup_size(8,8)
fn gradient(@builtin(global_invocation_id) p:vec3<u32>) {
  let w=size.width; let h=size.height; let x=p.x; let y=p.y;
  if(x>=w||y>=h){return;}
  let i=p.z*w*h+y*w+x;
  gradients[i]=vec2<f32>(0.0);
  if(x<2u||y<2u||x+2u>=w||y+2u>=h){return;}
  for(var dy=0u;dy<5u;dy++){
    for(var dx=0u;dx<5u;dx++){
      if((rgba[p.z*w*h+(y+dy-2u)*w+x+dx-2u]>>24u)<150u){return;}
    }
  }
  let gx=-blurred[i-w-1u]+blurred[i-w+1u]-2.0*blurred[i-1u]+2.0*blurred[i+1u]-blurred[i+w-1u]+blurred[i+w+1u];
  let gy=-blurred[i-w-1u]-2.0*blurred[i-w]-blurred[i-w+1u]+blurred[i+w-1u]+2.0*blurred[i+w]+blurred[i+w+1u];
  gradients[i]=vec2<f32>(length(vec2<f32>(gx,gy)),atan2(gy,gx));
}
@compute @workgroup_size(8,8)
fn classify(@builtin(global_invocation_id) p:vec3<u32>) {
  let w=size.width; let h=size.height; let x=p.x; let y=p.y;
  if(x>=w||y>=h){return;}
  let i=p.z*w*h+y*w+x;
  edges[i]=0u;
  if(x<2u||y<2u||x+2u>=w||y+2u>=h||w<8u||h<8u){return;}
  let mag=gradients[i].x;
  if(mag<59.98){return;}
  if(abs(mag-60.0)<0.02||abs(mag-140.0)<0.02){edges[i]=3u;return;}
  let angle=(gradients[i].y*57.295779513+180.0)%180.0;
  if(abs(angle-22.5)<0.1||abs(angle-67.5)<0.1||abs(angle-112.5)<0.1||abs(angle-157.5)<0.1){
    edges[i]=3u;return;
  }
  var step=1u;
  if(angle>=22.5&&angle<67.5){step=w-1u;}
  else if(angle>=67.5&&angle<112.5){step=w;}
  else if(angle>=112.5&&angle<157.5){step=w+1u;}
  let a=gradients[i-step].x;let b=gradients[i+step].x;
  if(mag<a-0.02||mag<b-0.02){return;}
  if(abs(mag-a)<0.02||abs(mag-b)<0.02){edges[i]=3u;return;}
  edges[i]=select(1u,2u,mag>=140.0);
}
`;

export interface GpuInteriorClassifier {
  classify(pixels:Uint8Array|Uint8ClampedArray,width:number,height:number):Promise<Uint8Array>;
  classifyBatch(images:readonly (Uint8Array|Uint8ClampedArray)[],width:number,height:number):Promise<Uint8Array[]>;
  destroy():void;
}

/** Owns one device and pipeline; no software adapter or browser flag changes. */
export async function createGpuInteriorClassifier():Promise<GpuInteriorClassifier|null>{
  const gpu=(navigator as Partial<Navigator>).gpu;
  if(gpu===undefined)return null;
  const adapter=await gpu.requestAdapter()??await gpu.requestAdapter({featureLevel:'compatibility'});
  if(adapter===null||adapter.info.isFallbackAdapter)return null;
  const device=await adapter.requestDevice();
  console.info("GPU ink adapter",adapter.info.vendor,adapter.info.architecture,adapter.info.isFallbackAdapter);
  try {
  const module=device.createShaderModule({code:shader});
  const info=await module.getCompilationInfo();
  if(info.messages.some(message=>message.type==='error')){
    throw new Error(info.messages.map(message=>message.message).join('; '));
  }
  const layout=device.createBindGroupLayout({entries:[
    {binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:'uniform'}},
    {binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:'read-only-storage'}},
    ...[2,3,4].map(binding=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type:'storage' as const}})),
  ]});
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
  const pipelines=await Promise.all(['blur','gradient','classify'].map(entryPoint=>
    device.createComputePipelineAsync({layout:pipelineLayout,compute:{module,entryPoint}})));
  const classifyBatch:GpuInteriorClassifier['classifyBatch']=async(images,width,height)=>{
      if(width<1||height<1||width>256||height>256||images.length<1||images.length>64||
         images.some(pixels=>pixels.length!==width*height*4))throw new Error('Invalid GPU contour dimensions');
      const stride=width*height;
      const n=stride*images.length;
      const buffers:GPUBuffer[]=[];
      const alloc=(size:number,usage:GPUBufferUsageFlags)=>{
        const b=device.createBuffer({size,usage});buffers.push(b);return b;
      };
      try{
        const size=alloc(8,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
        const input=alloc(n*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST);
        const blurred=alloc(n*4,GPUBufferUsage.STORAGE);
        const gradients=alloc(n*8,GPUBufferUsage.STORAGE);
        const edge=alloc(n*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC);
        const readback=alloc(n*4,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
        device.queue.writeBuffer(size,0,new Uint32Array([width,height]));
        const packed=new Uint8Array(n*4);
        for(let i=0;i<images.length;i++)packed.set(images[i],i*stride*4);
        device.queue.writeBuffer(input,0,packed);
        const group=device.createBindGroup({layout,entries:[size,input,blurred,gradients,edge].map((buffer,binding)=>({binding,resource:{buffer}}))});
        const encoder=device.createCommandEncoder();
        for(const pipeline of pipelines){
          const pass=encoder.beginComputePass();
          pass.setPipeline(pipeline);pass.setBindGroup(0,group);
          pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8),images.length);pass.end();
        }
        encoder.copyBufferToBuffer(edge,0,readback,0,n*4);
        device.queue.submit([encoder.finish()]);
        await readback.mapAsync(GPUMapMode.READ);
        const candidate=new Uint32Array(readback.getMappedRange());
        const result=images.map((pixels,i)=>repairUncertainEdges(candidate.subarray(i*stride,(i+1)*stride),pixels,width,height));
        readback.unmap();
        return result;
      }finally{for(const buffer of buffers)buffer.destroy();}
  };
  return {
    async classify(pixels,width,height){return (await classifyBatch([pixels],width,height))[0];},
    classifyBatch,
    destroy(){device.destroy();},
  };
  } catch(error){device.destroy();throw error;}
}
