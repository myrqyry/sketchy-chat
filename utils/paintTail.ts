import type { SevenTVPaint } from '../types';
import {resolvePaintPaper} from './paintPaper';

const SVG_NS='http://www.w3.org/2000/svg';
const XHTML_NS='http://www.w3.org/1999/xhtml';

/** Paint the solid tail silhouette without touching its rough outline. */
export function applyTailPaint(
  fillGroup:SVGGElement, paint:SevenTVPaint, id:string,
  width:number,height:number,fallback:string,
):void{
  let mask=fillGroup.querySelector<SVGMaskElement>('mask[data-tail-mask]');
  let surface=fillGroup.querySelector<SVGForeignObjectElement>('[data-tail-paint]');
  if(!mask||!surface){
    mask=document.createElementNS(SVG_NS,'mask');
    mask.id=id;
    mask.setAttribute('data-tail-mask','');
    mask.setAttribute('maskUnits','userSpaceOnUse');
    mask.setAttribute('maskContentUnits','userSpaceOnUse');
    mask.style.maskType='alpha';
    const paths=Array.from(fillGroup.childNodes);
    for(const node of paths)mask.appendChild(node);
    fillGroup.appendChild(mask);
    surface=document.createElementNS(SVG_NS,'foreignObject');
    surface.setAttribute('data-tail-paint','');
    surface.setAttribute('mask','url(#'+id+')');
    fillGroup.appendChild(surface);
  }
  // Allow the rough stroke to extend slightly beyond the nominal box.
  const margin=24;
  for(const element of [mask,surface]){
    element.setAttribute('x',String(-margin));
    element.setAttribute('y',String(-margin));
    element.setAttribute('width',String(width+2*margin));
    element.setAttribute('height',String(height+2*margin));
  }
  const paper=resolvePaintPaper(fallback);
  const plane=document.createElementNS(XHTML_NS,'div');
  Object.assign(plane.style,{position:'relative',width:'100%',height:'100%',backgroundColor:paper.paper,pointerEvents:'none'});
  const colors=document.createElementNS(XHTML_NS,'div');
  Object.assign(colors.style,{position:'absolute',inset:'0',opacity:String(paper.opacity)});
  for(const [index,layer] of paint.layers.entries()){
    const fill=document.createElementNS(XHTML_NS,'div');
    fill.setAttribute('data-tail-paint-layer',String(index));
    Object.assign(fill.style,{position:'absolute',inset:'0',opacity:String(layer.opacity),
      ...(layer.backgroundImage!==undefined && layer.backgroundImage!==""?{backgroundImage:layer.backgroundImage,backgroundSize:'100% 100%'}:{backgroundColor:layer.color}),
    });
    colors.appendChild(fill);
  }
  plane.appendChild(colors);
  surface.replaceChildren(plane);
}
