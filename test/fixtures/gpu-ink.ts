import {createGpuInteriorClassifier} from './gpuInteriorInk';
import {classifyInteriorEdges,chainInteriorEdges} from '../../utils/interiorInk';
import {streamAnimatedFrames} from '../../utils/animatedFrames';

interface Timing {count:number;cpuMs:number;gpuMs:number;different:number}
interface BatchTiming {count:number;gpuMs:number;different:number}
interface GpuInkProof {results:Record<string,Timing>;mismatches:string[];batches:Record<string,BatchTiming>}
declare global {interface Window {gpuInkProof?:GpuInkProof;gpuInkError?:string}}
void (async()=>{
  const gpu=await createGpuInteriorClassifier();
  if(gpu===null)throw new Error('No hardware WebGPU adapter');
  const images:{pixels:Uint8ClampedArray;width:number;height:number;label:string}[]=[];
  let seed=12345;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;};
  for(const size of [48,96,256]){
    for(let i=0;i<12;i++){
      const pixels=new Uint8ClampedArray(size*size*4);
      for(let j=0;j<pixels.length;j+=4)pixels.set([random(),random(),random(),i%3===0?random():255],j);
      images.push({pixels,width:size,height:size,label:'synthetic-'+String(size)+'-'+String(i)});
    }
  }
  const urls=[
    ['/preview/star.gif','image/gif'],
    ['https://d2egosedh0nm8l.cloudfront.net/emotes/4148074/fullsize','image/gif'],
    ['https://cdn.betterttv.net/emote/566ca38765dbbdab32ec0560/2x','image/gif'],
    ['https://cdn.7tv.app/emote/01FKXHN0JR0008TM5NY9QEGD84/2x.webp','image/webp'],
  ] as const;
  for(const [url,mime] of urls){
    const bytes=await (await fetch(url.startsWith('/')?url:'/api/emote?url='+encodeURIComponent(url))).arrayBuffer();
    for await(const frame of streamAnimatedFrames(bytes,mime,36)){
      const image=new Image();
      await new Promise<void>((resolve,reject)=>{image.onload=()=>{resolve();};image.onerror=()=>{reject(new Error('Frame load failed'));};image.src=frame.dataUrl;});
      const scale=Math.max(1,48/Math.min(image.width,image.height));
      const width=Math.ceil(image.width*scale),height=Math.ceil(image.height*scale);
      if(width>256||height>256)continue;
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      if(!context)throw new Error('No canvas');
      context.drawImage(image,0,0,width,height);
      images.push({pixels:context.getImageData(0,0,width,height).data,width,height,label:url+'#'+String(frame.index)});
    }
  }
  const results:Record<string,Timing>={};
  const mismatches:string[]=[];
  const baseline=new Map<string,Uint8Array>();
  try{
    for(const image of images){
      const {pixels,width,height,label}=image;
      const key=label.startsWith('synthetic')?label.split('-')[1]:'real';
      const row=results[key]??={count:0,cpuMs:0,gpuMs:0,different:0};
      const t=performance.now();const cpu=classifyInteriorEdges(pixels,width,height);row.cpuMs+=performance.now()-t;baseline.set(label,cpu);
      const g=performance.now();const candidate=await gpu.classify(pixels,width,height);row.gpuMs+=performance.now()-g;
      row.count++;
      if(cpu.some((value,i)=>value!==candidate[i])){
        row.different++;
        if(mismatches.length<20)mismatches.push(label);
      }
      // Exact classification implies exact shared chain geometry.
      if(JSON.stringify(chainInteriorEdges(cpu,width,height))!==JSON.stringify(chainInteriorEdges(candidate,width,height)))throw new Error('Contour mismatch '+label);
    }
    const groups=new Map<string,typeof images>();
    for(const image of images){
      const key=String(image.width)+'x'+String(image.height);
      const group=groups.get(key)??[];
      group.push(image);groups.set(key,group);
    }
    const batches:Record<string,BatchTiming>= {};
    for(const batchSize of [4,16,64]){
      const stats={count:0,gpuMs:0,different:0};
      for(const group of groups.values()){
        for(let i=0;i<group.length;i+=batchSize){
          const chunk=group.slice(i,i+batchSize);
          const t=performance.now();
          const results=await gpu.classifyBatch(chunk.map(image=>image.pixels),chunk[0].width,chunk[0].height);
          stats.gpuMs+=performance.now()-t;
          for(let j=0;j<chunk.length;j++){
            const expected=baseline.get(chunk[j].label);
            if(expected===undefined||expected.some((v,k)=>v!==results[j][k]))stats.different++;
            stats.count++;
          }
        }
      }
      batches[String(batchSize)]=stats;
    }
    window.gpuInkProof={results,mismatches,batches};
  }finally{gpu.destroy();}
})().catch((error:unknown)=>{window.gpuInkError=String(error);});
