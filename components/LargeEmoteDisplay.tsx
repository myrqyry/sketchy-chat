import React,{useMemo,useRef,useState,useLayoutEffect,useEffect} from 'react';
import {MessageContent} from './ChatMessageItem';
import type {MessageRenderConfig} from '../types';
import type {LargeEmoteRequest} from '../utils/largeEmoteCommand';
import {getThemeColors} from '../utils/colors';
import { resolveMaterialColors } from '../utils/printMaterials';
import {useSketchyImages} from '../hooks/useSketchyImages';

export function LargeEmoteDisplay({request,config,onReady}:{request:LargeEmoteRequest;config:MessageRenderConfig;onReady:(id:string)=>void}){
  const ref=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState(96);
  useLayoutEffect(()=>{
    const region=ref.current;
    if(!region)return;
    const measure=()=>setSize(Math.max(1,Math.min(192,Math.floor(Math.min(region.clientWidth-8,region.clientHeight-8)))));
    measure();
    const observer=new ResizeObserver(measure);observer.observe(region);return ()=>observer.disconnect();
  },[]);
  const node=request.emote;
  const colors=resolveMaterialColors(getThemeColors(config.themeColor,{useUserColorBoxes:config.userColorMessageBoxes,userAccentColor:request.message.color,username:request.message.username}),config.printMaterial,config.printMaterialPalette,config.userColorMessageBoxes || (config.sevenTVPaintsEnabled && Boolean(request.message.sevenTVPaint?.layers.length)));
  const urls=useMemo(()=>[...(node.isLocalSticker?[]:[node.src]),...(node.overlays?.map(layer=>layer.src)??[])],[node]);
  const options=useMemo(()=>({
    optimizeLongEmotes:config.optimizeLongEmotes,emoteFrameThreshold:config.emoteFrameThreshold,
    vectorStyle:config.imageVectorStyle,roughOptions:config.imageRoughOptions,roughness:config.emoteRoughness,
    fillWeight:config.emoteFillWeight,bowing:config.bowing,size:96,
    stroke:colors.strokeColor,background:colors.backgroundColor,strokeWidth:config.emoteStrokeWidth,
    boilFrames:config.animateScribble?Math.max(2,Math.min(4,Math.round(config.boilIntensity))):1,
    boilStrength:Math.max(.5,Math.min(2.5,config.boilIntensity/3)),
  }),[config,colors.strokeColor,colors.backgroundColor]);
  const {sources,loading}=useSketchyImages(urls,config.sketchyEmotes,options);
  useEffect(()=>{if(loading.size===0)onReady(request.message.id);},[loading.size,onReady,request.message.id]);
  const base=config.sketchyEmotes?96:size;
  return <div ref={ref} className="large-emote-layer" data-large-emote={request.message.id} aria-hidden="true">
    <div className="large-emote-art" style={{width:size,height:size}}>
      <div style={{transform:'scale('+String(size/base)+')',fontSize:base,lineHeight:1}}>
        <MessageContent nodes={[node]} emoteSources={sources} emoteLoading={loading}
          sketchyEmotes={config.sketchyEmotes} emoteSizeMultiplier={base/32} emoteSizeFit="contain"
          emoteInkRoughness={config.emoteRoughness} emoteInkStrokeWidth={config.emoteStrokeWidth}
          strokeColor={colors.strokeColor} backgroundColor={colors.backgroundColor}
          animationSpeed={config.animationSpeed} animateScribble={config.animateScribble}/>
      </div>
    </div>
  </div>;
}
