import {useEffect,useRef,type CSSProperties,type RefObject} from 'react';
import type {InkAtlas,InkAtlasTile} from '../types';

interface Props {
  atlas:InkAtlas;
  durations?:number[];
  alt:string;
  width:number|string;
  height:number|string;
  stretch?:boolean;
  artworkRef?:RefObject<HTMLImageElement|SVGSVGElement|null>;
  style?:CSSProperties;
  className?:string;
}
const cropBox=(tile:InkAtlasTile)=>[tile.x,tile.y,tile.width,tile.height].join(' ');
const outerBox=(tile:InkAtlasTile)=>'0 0 '+String(tile.width)+' '+String(tile.height);

/** Render the same shared atlas textures for the entire loop. A nested
 * viewport clips the selected tile even when the outer image is letterboxed. */
export function AtlasArtwork({atlas,durations,alt,width,height,stretch=false,artworkRef,style,className}:Props){
  const outer=useRef<SVGSVGElement>(null);
  const crop=useRef<SVGSVGElement>(null);
  const first=atlas.frames[0];
  useEffect(()=>{
    const view=outer.current,window=crop.current;
    if(view===null||window===null)return;
    let index=0,active=-1,timer:ReturnType<typeof globalThis.setTimeout>|undefined;
    const pageImages=Array.from(window.querySelectorAll('image'));
    const show=()=>{
      const tile=atlas.frames[index];
      view.setAttribute('viewBox',outerBox(tile));
      view.setAttribute('data-atlas-frame',String(index));
      window.setAttribute('viewBox',cropBox(tile));
      window.setAttribute('width',String(tile.width));
      window.setAttribute('height',String(tile.height));
      if(active!==tile.page){
        if(active>=0)pageImages[active]?.setAttribute('visibility','hidden');
        pageImages[tile.page]?.setAttribute('visibility','visible');
        active=tile.page;
      }
    };
    // Reset the first tile and any previously visible page when artwork changes.
    pageImages.forEach(image=>{image.setAttribute('visibility','hidden');});
    show();
    const advance=()=>{
      index=(index+1)%atlas.frames.length;
      show();
      timer=globalThis.setTimeout(advance,Math.max(10,durations?.[index]??150));
    };
    if(atlas.frames.length>1)timer=globalThis.setTimeout(advance,Math.max(10,durations?.[0]??150));
    return ()=>{globalThis.clearTimeout(timer);};
  },[atlas,durations]);
  return <svg ref={node=>{outer.current=node;if(artworkRef!==undefined)artworkRef.current=node;}}
    data-emote-atlas="" data-atlas-frame="0" role="img" aria-label={alt}
    width={width} height={height} viewBox={outerBox(first)}
    preserveAspectRatio={stretch?'none':'xMidYMid meet'} className={className}
    style={{display:'block',overflow:'hidden',...style}}>
    <svg ref={crop} width={first.width} height={first.height} viewBox={cropBox(first)} overflow="hidden">
      {atlas.pages.map((page,index)=><image key={index} href={page.dataUrl} width={page.width} height={page.height}
        visibility={index===first.page?'visible':'hidden'}/>)}
    </svg>
  </svg>;
}
