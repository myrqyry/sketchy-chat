/**
 * Bounded internal contour extraction for emotes.
 *
 * Inspired by ScribblyV's Canny/NMS/hysteresis pipeline. Unlike broad VTracer
 * color regions, these strokes retain eyes, mouths and small interior marks.
 * Transparent perimeter edges are excluded: the exterior belongs to VTracer.
 */
export type InkStroke = [number, number][];
const MAX_SIDE = 256;
const MAX_PATHS = 36;
const MAX_POINTS = 1500;
const ADJACENT: readonly (readonly [number, number])[] = [
  [0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1],
];

export function classifyInteriorEdges(
  pixels: Uint8ClampedArray | Uint8Array, width: number, height: number,
): Uint8Array {
  if(width<1 || height<1 || width>MAX_SIDE || height>MAX_SIDE ||
     width*height>MAX_SIDE*MAX_SIDE || pixels.length!==width*height*4) {
    throw new Error('Interior tracing exceeds input budget or dimensions');
  }
  if(width<8 || height<8) return new Uint8Array(width*height);
  const n=width*height;
  const alpha=new Uint8Array(n);
  const gray=new Float32Array(n);
  for(let i=0;i<n;i++){
    const offset=i*4;
    alpha[i]=pixels[offset+3];
    gray[i]=0.299*pixels[offset]+0.587*pixels[offset+1]+0.114*pixels[offset+2];
  }
  const blurred=new Float32Array(n);
  for(let y=1;y<height-1;y++) for(let x=1;x<width-1;x++){
    const i=y*width+x;
    blurred[i]=(gray[i-width-1]+2*gray[i-width]+gray[i-width+1]+
      2*gray[i-1]+4*gray[i]+2*gray[i+1]+
      gray[i+width-1]+2*gray[i+width]+gray[i+width+1])/16;
  }
  const magnitude=new Float32Array(n);
  const angle=new Float32Array(n);
  const eligible=new Uint8Array(n);
  for(let y=2;y<height-2;y++) for(let x=2;x<width-2;x++){
    const i=y*width+x;
    // A 5x5 alpha neighborhood blocks unwanted silhouette outlines.
    let opaque=true;
    for(let dy=-2;dy<=2 && opaque;dy++) for(let dx=-2;dx<=2;dx++){
      if(alpha[i+dy*width+dx]<150){opaque=false;break;}
    }
    if(!opaque)continue;
    const gx=-blurred[i-width-1]+blurred[i-width+1]-2*blurred[i-1]+
      2*blurred[i+1]-blurred[i+width-1]+blurred[i+width+1];
    const gy=-blurred[i-width-1]-2*blurred[i-width]-blurred[i-width+1]+
      blurred[i+width-1]+2*blurred[i+width]+blurred[i+width+1];
    magnitude[i]=Math.hypot(gx,gy);
    angle[i]=Math.atan2(gy,gx);
    eligible[i]=1;
  }
  const edge=new Uint8Array(n);
  // Non-maximum suppression and strong/weak edge classification.
  for(let y=2;y<height-2;y++) for(let x=2;x<width-2;x++){
    const i=y*width+x, mag=magnitude[i];
    if(!eligible[i]||mag<60)continue;
    const a=(angle[i]*180/Math.PI+180)%180;
    const near=a<22.5||a>=157.5?[1,-1]:
      a<67.5?[1-width,width-1]:
      a<112.5?[width,-width]:
      [width+1,-width-1];
    if(mag<magnitude[i+near[0]] || mag<magnitude[i+near[1]])continue;
    if(mag>=140)edge[i]=2;
    else edge[i]=1;
  }
  return edge;
}

export function chainInteriorEdges(classified:Uint8Array,width:number,height:number):InkStroke[]{
  const n=width*height;
  if(classified.length!==n)throw new Error('Invalid edge dimensions');
  const edge=classified.slice();
  const queue:number[]=[];
  for(let i=0;i<n;i++)if(edge[i]===2)queue.push(i);
  // Follow weaker strokes only when they connect to a confident edge.
  // Hysteresis expands the queue while scanning it.
  let head=0;
  while(head<queue.length){
    const i=queue[head++],x=i%width,y=Math.floor(i/width);
    for(const [dx,dy] of ADJACENT){
      const nx=x+dx,ny=y+dy;
      if(nx<1||ny<1||nx>=width-1||ny>=height-1)continue;
      const j=ny*width+nx;
      if(edge[j]===1){edge[j]=2;queue.push(j);}
    }
  }
  const neighbors=(idx:number):number[]=>{
    const x=idx%width,y=Math.floor(idx/width), result:number[]=[];
    for(const [dx,dy] of ADJACENT){
      const nx=x+dx,ny=y+dy;
      if(nx<1||ny<1||nx>=width-1||ny>=height-1)continue;
      const j=ny*width+nx;
      if(edge[j]===2) result.push(j);
    }
    return result;
  };
  const seeds:number[]=[];
  for(let i=0;i<n;i++)if(edge[i]===2)seeds.push(i);
  // Starting at endpoints retains the useful strokes rather than fragments.
  seeds.sort((a,b)=>neighbors(a).length-neighbors(b).length);
  const visited=new Uint8Array(n), chains:InkStroke[]=[];
  for(const seed of seeds){
    if(visited[seed])continue;
    let current=seed,previous=-1;
    const chain:InkStroke=[];
    while(!visited[current] && chain.length<128){
      visited[current]=1;
      chain.push([current%width,Math.floor(current/width)]);
      const next=neighbors(current).filter(i=>!visited[i]);
      if(!next.length)break;
      if(previous<0){current=next[0];previous=seed;continue;}
      const px=previous%width,py=Math.floor(previous/width);
      const cx=current%width,cy=Math.floor(current/width);
      // Prefer direction continuity across pixel junctions.
      next.sort((a,b)=>{
        const score=(i:number)=>{
          const dx=i%width-cx,dy=Math.floor(i/width)-cy;
          return (cx-px)*dx+(cy-py)*dy;
        };
        return score(b)-score(a);
      });
      previous=current;current=next[0];
    }
    if(chain.length>=4){
      const length=chain.reduce((sum,p,i)=>i?sum+Math.hypot(p[0]-chain[i-1][0],p[1]-chain[i-1][1]):0,0);
      if(length>=5) chains.push(chain);
    }
  }
  chains.sort((a,b)=>b.length-a.length);
  const result:InkStroke[]=[];
  let used=0;
  for(const chain of chains){
    if(result.length>=MAX_PATHS || used>=MAX_POINTS)break;
    const simplified:InkStroke=[];
    for(let i=0;i<chain.length;i++){
      if(i!==0 && i!==chain.length-1 && i%2!==0)continue;
      const p=chain[i];
      // A light average removes pixel stairs without inventing interior marks.
      if(i>0 && i<chain.length-1){
        const prev=chain[i-1],next=chain[i+1];
        simplified.push([(prev[0]+p[0]*2+next[0])/4,(prev[1]+p[1]*2+next[1])/4]);
      } else simplified.push(p);
    }
    const kept=simplified.slice(0,MAX_POINTS-used);
    if(kept.length<3)break;
    result.push(kept);used+=kept.length;
  }
  return result;
}


export function traceInteriorInk(pixels:Uint8Array|Uint8ClampedArray,width:number,height:number):InkStroke[]{
  return chainInteriorEdges(classifyInteriorEdges(pixels,width,height),width,height);
}
