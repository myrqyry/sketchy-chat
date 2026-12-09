import type { SevenTVPaint } from '../types';

const SVG_NS='http://www.w3.org/2000/svg';
const XHTML_NS='http://www.w3.org/1999/xhtml';

/** Use the real Rough.js stroke as an alpha mask, not a new border shape.
 * CSS gradients and image layers keep their original opacity and ordering.
 * Moving the existing paths into the mask preserves the reveal/boil targets. */
export function applyOutlinePaint(
  outline:SVGGElement, paint:SevenTVPaint, id:string,
  width:number,height:number,fallback:string,
):void{
  let mask=outline.querySelector<SVGMaskElement>('mask[data-outline-mask]');
  let surface=outline.querySelector<SVGForeignObjectElement>('[data-outline-paint]');
  if(!mask||!surface){
    mask=document.createElementNS(SVG_NS,'mask');
    mask.id=id;
    mask.setAttribute('data-outline-mask','');
    mask.setAttribute('maskUnits','userSpaceOnUse');
    mask.setAttribute('maskContentUnits','userSpaceOnUse');
    mask.style.maskType='alpha';
    const paths=Array.from(outline.childNodes);
    for(const node of paths)mask.appendChild(node);
    outline.appendChild(mask);
    surface=document.createElementNS(SVG_NS,'foreignObject');
    surface.setAttribute('data-outline-paint','');
    surface.setAttribute('mask','url(#'+id+')');
    outline.appendChild(surface);
  }
  // Allow the rough stroke to extend slightly beyond the nominal box.
  const margin=24;
  for(const element of [mask,surface]){
    element.setAttribute('x',String(-margin));
    element.setAttribute('y',String(-margin));
    element.setAttribute('width',String(width+2*margin));
    element.setAttribute('height',String(height+2*margin));
  }
  const plane=document.createElementNS(XHTML_NS,'div');
  Object.assign(plane.style,{position:'relative',width:'100%',height:'100%',backgroundColor:fallback,pointerEvents:'none'});
  for(const [index,layer] of paint.layers.entries()){
    const fill=document.createElementNS(XHTML_NS,'div');
    fill.setAttribute('data-outline-paint-layer',String(index));
    Object.assign(fill.style,{position:'absolute',inset:'0',opacity:String(layer.opacity),
      ...(layer.backgroundImage!==undefined && layer.backgroundImage!==""?{backgroundImage:layer.backgroundImage,backgroundSize:'100% 100%'}:{backgroundColor:layer.color}),
    });
    plane.appendChild(fill);
  }
  surface.replaceChildren(plane);
}
