import {absolutize,normalize,parsePath} from 'path-data-parser';
const NS = 'http://www.w3.org/2000/svg';
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
const PAINT = /^#[\da-f]{6}$/i;
const MAX_PATHS = 48;

type Pixels = Uint8Array | Uint8ClampedArray;
type Color = [number,number,number];
const rgb = (value:string):Color => [1,3,5].map(i=>parseInt(value.slice(i,i+2),16)) as Color;

/** Quantize only the quality diagnostic, never the artwork. Repeated opaque
 * accents matter even on a largely solid face. */
function pigmentCoverageError(doc:Document,pixels:Pixels):number{
  const colors:Color[]=[];
  const seen=new Set<string>();
  for(const path of doc.querySelectorAll('path[d]')){
    let value:string|null=null;
    for(let node:Element|null=path;node&&value===null;node=node.parentElement)value=node.getAttribute('fill');
    if(value!==null&&PAINT.test(value)&&!seen.has(value.toLowerCase())){
      seen.add(value.toLowerCase());colors.push(rgb(value));
    }
  }
  const bins=new Map<number,{count:number;r:number;g:number;b:number}>();
  let opaque=0;
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]<192)continue;
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    const key=((r>>4)<<8)|((g>>4)<<4)|(b>>4);
    const sample=bins.get(key);
    if(sample){sample.count++;sample.r+=r;sample.g+=g;sample.b+=b;}
    else bins.set(key,{count:1,r,g,b});
    opaque++;
  }
  const significant=[...bins.values()].filter(bin=>bin.count>=Math.max(4,opaque*.001))
    .sort((a,b)=>b.count-a.count).slice(0,32);
  let total=0,missing=0;
  for(const bin of significant){
    const weight=Math.sqrt(bin.count);
    const r=bin.r/bin.count,g=bin.g/bin.count,b=bin.b/bin.count;
    const distance=colors.reduce((best,c)=>Math.min(best,(r-c[0])**2+(g-c[1])**2+(b-c[2])**2),Infinity);
    total+=weight;
    if(distance>40**2)missing+=weight;
  }
  return total>0?missing/total:0;
}

export function needsDetailTrace(svg: string | null,pixels?:Pixels): boolean {
  if (svg === null || svg === '') return true;
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const count=doc.querySelectorAll('path[d]').length;
  return !!doc.querySelector('parsererror') || count <= 2 ||
    (pixels!==undefined&&count<=12&&pigmentCoverageError(doc,pixels)>.08);
}

/** Do not replace a usable trace solely because another has more paths.
 * Outside the existing sparse-geometry recovery, require better pigment coverage. */
export function shouldUseDetailTrace(primary:string|null,detail:string,pixels:Pixels):boolean{
  if(primary===null||primary==='')return true;
  const parser=new DOMParser();
  const before=parser.parseFromString(primary,'image/svg+xml');
  const count=before.querySelectorAll('path[d]').length;
  if(before.querySelector('parsererror')||count===0)return true;
  const after=parser.parseFromString(detail,'image/svg+xml');
  const oldError=pigmentCoverageError(before,pixels),newError=pigmentCoverageError(after,pixels);
  return newError+.03<oldError||(count<=2&&newError<=oldError);
}

/** Approximate enclosing bounds using absolute control-point extents.
 * Rustorizer's disjoint pigment regions can contain holes; broad rough
 * hatches must be painted before tiny details. VTracer is not reordered. */
function pathBoundsArea(d:string):number{
  const segments=normalize(absolutize(parsePath(d)));
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const {data} of segments)for(let i=0;i+1<data.length;i+=2){
    const x=data[i],y=data[i+1];left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  return Number.isFinite(left)&&Number.isFinite(top)?(right-left)*(bottom-top):0;
}

/** The pinned engine emits tenths-of-pixel coordinates and inherited pigment.
 * Flatten only its supported, flat-color path subset. Reject anything else. */
export function normalizeRustorizerTrace(svg: string, width: number, height: number): string | null {
  if (svg.length > 64_000 || width <= 0 || height <= 0) return null;
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (doc.querySelector('parsererror') || root.localName !== 'svg' || root.namespaceURI !== NS) return null;
  const box = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (box.length !== 4 || box[0] !== 0 || box[1] !== 0 || box[2] !== width * 10 || box[3] !== height * 10) return null;
  const paths = Array.from(root.querySelectorAll('path'));
  if (paths.length < 3 || paths.length > MAX_PATHS) return null;
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (!['svg', 'g', 'path'].includes(node.localName) || node.namespaceURI !== NS ||
        Array.from(node.attributes).some(a => !['xmlns','width','height','viewBox','id','fill','fill-rule','d'].includes(a.name))) return null;
  }
  const out = doc.createElementNS(NS, 'svg');
  out.setAttribute('width', String(width));
  out.setAttribute('height', String(height));
  out.setAttribute('viewBox', '0 0 ' + String(width) + ' ' + String(height));
  const regions:{path:Element;area:number}[]=[];
  for (const path of paths) {
    const d = path.getAttribute('d') ?? '';
    if (!d || !/^[Mm]/.test(d) || d.replace(NUMBER, '').replace(/[MmLlHhVvCcSsQqTtZz\s,]/g, '')) return null;
    let fill: string | null = null;
    let fillRule: string | null = null;
    for (let node: Element | null = path; node; node = node.parentElement) {
      fill ??= node.getAttribute('fill');
      fillRule ??= node.getAttribute('fill-rule');
    }
    if (fill === null || !PAINT.test(fill) || (fillRule !== null && !['evenodd', 'nonzero'].includes(fillRule))) return null;
    const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi);
    if (!tokens) return null;
    const coords = tokens.map(token => /^[a-z]$/i.test(token) ? token : String(Number(token) / 10));
    if (coords.some(token => !/^[a-z]$/i.test(token) && !Number.isFinite(Number(token)))) return null;
    const flat = doc.createElementNS(NS, 'path');
    flat.setAttribute('d', coords.join(' '));
    flat.setAttribute('fill', fill);
    if (fillRule !== null) flat.setAttribute('fill-rule', fillRule);
    try{regions.push({path:flat,area:pathBoundsArea(coords.join(' '))});}catch{return null;}
  }
  regions.sort((a,b)=>b.area-a.area);
  for(const region of regions)out.appendChild(region.path);
  return new XMLSerializer().serializeToString(out);
}
