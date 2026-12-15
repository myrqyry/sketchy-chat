import '../../src/styles.css';
import {createRoot} from 'react-dom/client';
import ChatMessageItem from '../../components/ChatMessageItem';
import {DEFAULT_SETTINGS} from '../../components/SettingsPanel/constants';
import {streamAnimatedFrames,streamAnimatedPixels} from '../../utils/animatedFrames';
import {prepareRasterForTrace} from '../../utils/sketchyConverter';
import {traceRasterGeometry,getRasterGeometryStats} from '../../utils/rasterGeometry';
import {extractRasterGeometry} from '../../utils/rasterGeometryCore';
import {packInkFrame} from '../../utils/packInkFrame';
import {getSketchyImage} from '../../utils/sketchyImage';
import type {ChatMessage, MessageRenderConfig} from '../../types';

const assets = [
  {label:'Kick HYPERCLAP',url:'https://d2egosedh0nm8l.cloudfront.net/emotes/4148074/fullsize',count:31,ms:620},
  {label:'Kick collectible',url:'https://d2egosedh0nm8l.cloudfront.net/emotes/5747996/fullsize',count:8,ms:810},
  {label:'Kick KEKW',url:'https://d2egosedh0nm8l.cloudfront.net/emotes/37226/fullsize',count:0,ms:0},
  {label:'BTTV long GIF',url:'https://cdn.betterttv.net/emote/566ca38765dbbdab32ec0560/2x',count:492,ms:14760},
  {label:'7TV PartyParrot',url:'https://cdn.7tv.app/emote/01FKXHN0JR0008TM5NY9QEGD84/2x.webp',count:10,ms:330},
  {label:'Twitch Kappa',url:'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0',count:0,ms:0},
  {label:'FFZ',url:'https://cdn.frankerfacez.com/emote/128054/2',count:0,ms:0},
  {label:'Local GIF',url:'/preview/star.gif',count:8,ms:1040},
];
const renderConfig: MessageRenderConfig = {...DEFAULT_SETTINGS,
  optimizeLongEmotes:new URLSearchParams(location.search).get("full")!=="1",
  sketchyEmotes:true,sketchyBadges:false,animateScribble:false,strokeLineDash:[],maxWidth:360,
  imageVectorStyle:'noto',emoteSizeMultiplier:1,emoteRoughness:1.4,
  emoteFillWeight:1.5,entryAnimation:'none',exitAnimation:'none',
};
const host=document.getElementById('root');
if(host===null)throw new Error('Missing fixture root');
const root=createRoot(host);
root.render(<div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,padding:12}}>
  {assets.map(({label,url})=>{
    const message:ChatMessage={id:label,username:label,color:'#222222',
      message:label,content:label,parsedContent:[{type:'emote',src:url,alt:label}],
      badges:null,timestamp:0};
    return <section key={label} data-artwork={label}><ChatMessageItem message={message}
      badgesMap={{}} renderConfig={renderConfig} hideAfter={0} chatMode="vertical"/></section>;
  })}
</div>);
interface Proof {label:string;count:number;expected:number;sourceCount:number;ms:number;expectedMs:number;native:boolean;converted:boolean;uniqueBytes:number;elapsedMs:number;pages:number;tileParity:boolean;rawPixelMatches:number}
declare global {interface Window {emoteMotionProof?:Proof[];emoteFrameParity?:boolean;geometryWorkerParity?:boolean;geometryWorkerStats?:{completed:number;compatibility:number};emoteLoaderProof:{sawPending:boolean;sawRaw:boolean;firstConvertedMs:number;pendingAfter3s:boolean}}}
const inkOptions = {optimizeLongEmotes:renderConfig.optimizeLongEmotes,emoteFrameThreshold:renderConfig.emoteFrameThreshold,size:36,sizeFit:'height' as const,vectorStyle:'noto' as const,roughness:1.4,
  roughOptions:renderConfig.imageRoughOptions,fillWeight:1.5,bowing:renderConfig.bowing,
  strokeWidth:renderConfig.emoteStrokeWidth,boilFrames:1,
  boilStrength:Math.max(0.5,Math.min(2.5,renderConfig.boilIntensity/3))};
void (async()=>{
  const pixels=new Uint8Array(48*48*4);
  for(let y=8;y<40;y++)for(let x=8;x<40;x++){
    const i=(y*48+x)*4;pixels[i]=x*5;pixels[i+1]=y*5;pixels[i+2]=120;pixels[i+3]=255;
  }
  const [local,worker]=await Promise.all([extractRasterGeometry(pixels,48,48),traceRasterGeometry(pixels,48,48)]);
  window.geometryWorkerParity=local.svg!==null&&JSON.stringify(local)===JSON.stringify(worker);
})();
void Promise.all(assets.map(async asset=>{
  const started = performance.now();
  const result=await getSketchyImage(asset.url,inkOptions);
  const convertedAt=Math.round(performance.now()-started);
  const frames=result.frames??[result.dataUrl];
  const atlas=result.atlas;
  let tileParity=true;
  let rawPixelMatches=0;
  const stride=renderConfig.optimizeLongEmotes&&asset.count>renderConfig.emoteFrameThreshold?2:1;
  const expectedCount=Math.ceil(asset.count/stride);
  if(atlas!==undefined){
    const response=await fetch(asset.url.startsWith('/')?asset.url:'/api/emote?url='+encodeURIComponent(asset.url));
    const bytes=await response.arrayBuffer();
    const mime=asset.label.startsWith('7TV')?'image/webp':'image/gif';
    const referenceFrames=streamAnimatedFrames(bytes,mime,36,'height');
    const rawFrames=streamAnimatedPixels(bytes,mime,36,'height');
    const samples=new Map<number,string>();
    const expectedDurations:number[]=[];
    try{
      for(;;){
        const [reference,raw]=await Promise.all([referenceFrames.next(),rawFrames.next()]);
        if(reference.done===true||raw.done===true){
          if(reference.done!==raw.done)throw new Error('Source frame count mismatch');
          break;
        }
        const index=reference.value.index;
        const [oldPixels,newPixels]=await Promise.all([
          prepareRasterForTrace(reference.value.dataUrl,36,'height'),
          prepareRasterForTrace(raw.value.pixels,36,'height'),
        ]);
        if(reference.value.index!==raw.value.index||reference.value.delayMs!==raw.value.delayMs||
          oldPixels.traceWidth!==newPixels.traceWidth||oldPixels.traceHeight!==newPixels.traceHeight||
          !oldPixels.inkPixels.every((value,i)=>value===newPixels.inkPixels[i]))
          throw new Error('Raw source pixel mismatch: '+asset.label+' frame '+String(index));
        rawPixelMatches++;
        const retainedIndex=Math.floor(index/stride);
        expectedDurations[retainedIndex]=(expectedDurations[retainedIndex]??0)+reference.value.delayMs;
        if(index%stride===0&&(retainedIndex===0||retainedIndex===Math.floor(expectedCount/2)||retainedIndex===expectedCount-1))
          samples.set(retainedIndex,reference.value.dataUrl);
      }
    }finally{await referenceFrames.return(undefined);await rawFrames.return(undefined);}
    if(expectedDurations.length!==result.frameDurations?.length||!expectedDurations.every((delay,i)=>delay===result.frameDurations?.[i]))throw new Error("Incorrect retained frame durations: "+asset.label);
    const pixels=async(url:string,x:number,y:number,w:number,h:number)=>{
      const image=new Image();image.src=url;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      if(context===null)throw new Error('No tile test canvas');
      context.drawImage(image,x,y,w,h,0,0,w,h);
      return context.getImageData(0,0,w,h).data;
    };
    for(const [index,sourceUrl] of samples){
      const still=await getSketchyImage(sourceUrl,inkOptions);
      if(still.width===undefined||still.height===undefined)throw new Error('Missing still dimensions');
      const tile=atlas.frames[index];
      const [reference,actual]=await Promise.all([
        packInkFrame(still.dataUrl,still.width,still.height).then(url=>pixels(url,0,0,tile.width,tile.height)),
        pixels(atlas.pages[tile.page].dataUrl,tile.x,tile.y,tile.width,tile.height),
      ]);
      const different=reference.filter((v,i)=>v!==actual[i]).length;
      if(different>0)console.info('Atlas raster rounding',asset.label,index,JSON.stringify({different}));
      tileParity &&=different===0;
    }
    if(asset.label==='Local GIF')window.emoteFrameParity=tileParity;
  }
  return {label:asset.label,count:atlas?.frames.length??result.frames?.length??0,expected:expectedCount,sourceCount:asset.count,
    ms:result.frameDurations?.reduce((sum,delay)=>sum+delay,0)??0,expectedMs:asset.ms,
    native:result.liveSketch===true,
    converted:asset.count>0 ? atlas?.pages.every(page=>page.dataUrl.startsWith('data:image/png;base64,'))===true :
      frames.every(frame=>frame.startsWith('data:image/svg+xml;base64,')&&atob(frame.slice(frame.indexOf(',')+1)).includes('data-noto-vector-rough')),
    pages:atlas?.pages.length??0,tileParity,rawPixelMatches,
    uniqueBytes:[...new Set(atlas?.pages.map(page=>page.dataUrl)??frames)].reduce((sum,frame)=>sum+frame.length,0),elapsedMs:convertedAt};
})).then(proof=>{window.geometryWorkerStats=getRasterGeometryStats();window.emoteMotionProof=proof;});
