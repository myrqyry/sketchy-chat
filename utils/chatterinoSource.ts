/** Native Chatterino v1 boundary. Wire validation adapted from sibling
 * Overlay Kit src/chatterino-source.ts (999c2cd); presentation remains Sketchy.
 * Keep the shared normalized Chatbus event shape, never trust URL grants or raw
 * chat packets as instructions. No native grants in persistent settings. */
import {isChatEvent,type ChatEvent,type ChatConnectionState} from '@myrqyry/chatbus';
import type {ChatSourcePlatform} from '../types';
export interface NativeSource {platform:ChatSourcePlatform;channel:string}
export type NativePreference='auto'|'chatbus'|'chatterino';
export const nativePreference=(v:unknown):NativePreference=>v==='chatbus'||v==='chatterino'?v:'auto';
export const nativeDiscoveryAllowed=(origin:string)=>['https://myrqyry.github.io','http://127.0.0.1:5219','http://localhost:5219'].includes(origin);
export function nativeScope(source:NativeSource):string|null{
 const channel=source.channel;
 if(source.platform==='youtube')return /^[A-Za-z0-9_-]{11}$/.test(channel)?'youtube:'+channel:null;
 if(source.platform==='tiktok')return /^[a-z0-9._]{1,24}$/.test(channel)?'tiktok:'+channel:null;
 return /^[a-z0-9_-]{1,100}$/.test(channel)?source.platform+':'+channel:null;
}
function safeEndpoint(endpoint:unknown,source:NativeSource):URL|null{
 if(typeof endpoint!=='string'||endpoint.length>2048)return null;
 try{
  const url=new URL(endpoint),scope=nativeScope(source);
  if(!scope||url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||
    Number(url.port)!==5220||url.pathname!=='/events'||url.hash||
    url.searchParams.getAll('token').length!==1||! /^[a-f0-9]{64}$/.test(url.searchParams.get('token')??'')||
    [...url.searchParams.keys()].some(k=>k!=='token'))return null;
  return url;
 }catch{return null;}
}
export async function discoverChatterino(source:NativeSource,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<string|null>{
 const scope=nativeScope(source);if(!scope||signal?.aborted)return null;
 const controller=new AbortController(),abort=()=>controller.abort();
 const timer=setTimeout(abort,1800);signal?.addEventListener('abort',abort,{once:true});
 try{
  const url=new URL('http://127.0.0.1:5220/discover');url.searchParams.set('channel',scope);
  const response=await fetcher(url.href,{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal,referrerPolicy:'no-referrer'});
  if(!response.ok)return null;
  const body=await response.text();if(body.length>2048||controller.signal.aborted)return null;
  const value=record(JSON.parse(body));
  if(!value||value.service!=='chatterino7-v1'||value.version!==1||value.channel!==scope||
    value.transport!=='sse'||value.readOnly!==true)return null;
  return safeEndpoint(value.endpoint,source)?.href??null;
 }catch{return null;}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const image=(v:unknown):v is string=>{
 if(!text(v,2048))return false;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&!u.port&&
 (u.hostname==='d3aqoihi2n8ty8.cloudfront.net'&&u.pathname.startsWith('/actions/')||['yt3.ggpht.com','yt4.ggpht.com','yt3.googleusercontent.com'].includes(u.hostname)||['jtvnw.net','twitchcdn.net','7tv.app','7tv.io','betterttv.net','frankerfacez.com','kick.com','kickcdn.com','twimg.com','tiktokcdn.com','tiktokcdn-us.com','tiktokcdn-eu.com','byteoversea.com','ibytedtos.com','muscdn.com','byteimg.com']
 .some(s=>u.hostname===s||u.hostname.endsWith('.'+s)));}catch{return false;}
};
const paintColor=(v:unknown):boolean=>typeof v==='number'&&Number.isInteger(v)&&v>=-0x80000000&&v<=0xffffffff;
const finite=(v:unknown,min:number,max:number):boolean=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function validNativePaint(v:unknown):boolean{
 const p=record(v);
 if(!p||p.provider!=='7tv'||!text(p.id,128)||!p.id||
    p.gradients!==undefined||p.text!==undefined||
    (p.color!==undefined&&!paintColor(p.color)))return false;
 if(p.layers!==undefined){
  if(p.function!==undefined||!Array.isArray(p.layers)||p.layers.length<1||p.layers.length>12||
    !p.layers.every(v=>{
      const layer=record(v);if(!layer||!finite(layer.opacity,0,1))return false;
      if(layer.kind==='solid')return paintColor(layer.color);
      if(layer.kind==='image')return image(layer.url)&&['7tv.app','7tv.io'].some(s=>{const h=new URL(String(layer.url)).hostname;return h===s||h.endsWith('.'+s);});
      if(layer.kind!=='linear'&&layer.kind!=='radial')return false;
      if(layer.kind==='linear'&&!finite(layer.angle,-3600,3600))return false;
      if(layer.kind==='radial'&&!['circle','ellipse'].includes(String(layer.shape)))return false;
      if(typeof layer.repeating!=='boolean'||!Array.isArray(layer.stops)||layer.stops.length<2||layer.stops.length>32)return false;
      let previous=-1,first=-1;
      for(const v of layer.stops){const stop=record(v);if(!stop||!finite(stop.at,0,1)||!paintColor(stop.color)||Number(stop.at)<previous)return false;
       if(first<0)first=Number(stop.at);previous=Number(stop.at);}
      return first<previous;
    }))return false;
 }else if(p.function==='URL'){
  if(!image(p.imageUrl))return false;
 }else if(p.function==='LINEAR_GRADIENT'||p.function==='RADIAL_GRADIENT'){
  if(!Array.isArray(p.stops)||p.stops.length<2||p.stops.length>20||
     !p.stops.every(v=>{const s=record(v);return !!s&&finite(s.at,-5,5)&&paintColor(s.color);}))return false;
  if(p.angle!==undefined&&!finite(p.angle,-3600,3600))return false;
 }else return false;
 return p.shadows===undefined||(Array.isArray(p.shadows)&&p.shadows.length<=6&&p.shadows.every(v=>{
  const s=record(v);return !!s&&finite(s.xOffset,-40,40)&&finite(s.yOffset,-40,40)&&finite(s.radius,0,40)&&paintColor(s.color);
 }));
}
const images=(v:unknown):boolean=>v===undefined||(Array.isArray(v)&&v.length<=8&&v.every(a=>image(record(a)?.url)));
const emote=(v:unknown):boolean=>{
 const a=record(v);return !!a&&text(a.id,2048)&&!!a.id&&text(a.code,256)&&!!a.code&&image(a.url)&&
 (a.modifierFlags===undefined||(a.provider==='ffz'&&time(a.modifierFlags)&&a.modifierFlags<=0xffffffff))&&
 (a.modifier===undefined||(a.provider==='ffz'&&(a.modifier==='hidden'||a.modifier==='overlay')))&&
 images(a.images)&&(a.altUrls===undefined||(Array.isArray(a.altUrls)&&a.altUrls.length<=8&&a.altUrls.every(image)))&&typeof a.zeroWidth==='boolean'&&['twitch','kick','youtube','tiktok','7tv','bttv','ffz','emoji','custom'].includes(String(a.provider));
};
function validMessage(v:unknown,selection:NativeSource):boolean{
 const m=record(v);if(!m||!text(m.id,256)||!m.id||m.id.startsWith('automod_')||m.platform!==selection.platform||
 m.channelName!==selection.channel||!time(m.timestamp)||!text(m.text,8192)||
 !Array.isArray(m.fragments)||m.fragments.length>512)return false;
 const u=record(m.user);if(!u||u.platform!==selection.platform||!text(u.username,100)||!u.username||
 (u.displayName!==undefined&&!text(u.displayName,100))||(u.id!==undefined&&!text(u.id,128)))return false;
 if(u.namePaint!==undefined&&!validNativePaint(u.namePaint))return false;
 if(u.badges!==undefined&&(!Array.isArray(u.badges)||u.badges.length>64||!u.badges.every(b=>{
  const a=record(b);return !!a&&text(a.id,2048)&&text(a.name,256)&&image(a.url)&&images(a.images)&&a.svgBody===undefined;
 })))return false;
 return m.fragments.every((v:unknown)=>{
  const f=record(v);if(!f||!text(f.text,8192))return false;
  if(f.gigantified!==undefined && (typeof f.gigantified!=='boolean'||f.type!=='emote'||
    selection.platform!=='twitch'||record(f.emote)?.provider!=='twitch'))return false;
  if(f.type==='text')return true;
  if(f.type==='media')return selection.platform==='twitch'&&f.mediaType==='gif'&&text(f.id,128)&&/^[A-Za-z0-9]+$/.test(f.id)&&f.url==='https://i.giphy.com/'+f.id+'.webp'&&(f.alt===undefined||text(f.alt,8192));
  if(f.type==='cheermote')return selection.platform==='twitch'&&time(f.bits)&&f.bits>0&&(f.emote===undefined||emote(f.emote));
  return f.type==='emote'&&emote(f.emote)&&Array.isArray(f.overlays)&&f.overlays.length<=32&&f.overlays.every(emote)&&
   Array.isArray(f.modifiers)&&f.modifiers.length<=32&&f.modifiers.every(emote);
 });
}

export function parseNativeEvent(data:string,selection:NativeSource):ChatEvent|null{
 if(data.length>65536||nativeScope(selection)!==selection.platform+':'+selection.channel)return null;
 try{
  const value=record(JSON.parse(data));
  if(!value||value.platform!==selection.platform||value.channelName!==selection.channel||
     value.origin!=='live'||!time(value.timestamp))return null;
  const dataFields=record(value.data);
  const actor=record(value.user);
  if(value.user!==undefined&&(!actor||actor.platform!==selection.platform||!text(actor.username,100)||!actor.username))return null;
  const publicProvider=selection.platform==='youtube'||selection.platform==='tiktok';
  const paid=selection.platform==='youtube'&&value.type==='donation'&&dataFields?.kind==='super-chat'&&text(dataFields.formattedAmount,64)&&!!dataFields.formattedAmount;
  if(publicProvider&&!['message','donation','follow','message-delete','system'].includes(String(value.type)))return null;
  if(value.type==='message'||value.message!==undefined){
   if((!paid&&!['message','cheer','subscription'].includes(String(value.type)))||!validMessage(value.message,selection))return null;
   const message=record(value.message)!;
   const fragments=message.fragments as Record<string,unknown>[];
   const cheers=fragments.filter(f=>f.type==='cheermote');
   if(cheers.length&&(value.type!=='cheer'||!time(dataFields?.bits)||cheers.reduce((sum,f)=>sum+Number(f.bits),0)>dataFields.bits))return null;
  }else if(value.type==='subscription'){
   if(!dataFields||(!actor&&dataFields.anonymous!==true)||!['start','resub'].includes(String(dataFields.subscriptionPhase))||(dataFields.months!==undefined&&!time(dataFields.months)))return null;
  }else if(value.type==='gift-subscription'){
   if(!dataFields||(!actor&&dataFields.anonymous!==true)||dataFields.subscriptionPhase!=='gift'||!time(dataFields.count)||dataFields.count===0)return null;
  }else if(value.type==='raid'){
   if(!actor||!dataFields||!time(dataFields.count))return null;
  }else if(value.type==='stream-online'||value.type==='stream-offline'){
   if(!dataFields||(dataFields.streamId!==undefined&&!text(dataFields.streamId,128))||(dataFields.title!==undefined&&!text(dataFields.title,200))||(dataFields.startedAt!==undefined&&!text(dataFields.startedAt,64)))return null;
  }else if(value.type==='donation'){
   const gift=record(dataFields?.kickGift);
   if(!actor)return null;
   if(selection.platform==='youtube'){
    if(!['super-chat','super-sticker'].includes(String(dataFields?.kind))||!text(dataFields?.formattedAmount,64)||!dataFields.formattedAmount)return null;
   }else if(selection.platform==='tiktok'){
    if(!text(dataFields?.giftName,128)||!dataFields.giftName||!time(dataFields.count)||dataFields.count<1||dataFields.count>1000000)return null;
   }else if(selection.platform!=='kick'||!gift||!time(gift.amount)||gift.amount===0)return null;
  }else if(value.type==='follow'){
   if(selection.platform!=='tiktok'||!actor)return null;
  }else if(value.type==='reward-redemption'){
   const reward=record(dataFields?.reward);
   if(!actor||!reward||!text(reward.title,100)||!reward.title||
    (reward.cost!==undefined&&!time(reward.cost))||(dataFields?.bits!==undefined&&!time(dataFields.bits)))return null;
  }else if(value.type==='message-pin'){
   if(!dataFields||!text(dataFields.messageId,128)||!text(dataFields.text,500)||!text(dataFields.username,100)||(dataFields.expiresAtMs!==undefined&&!time(dataFields.expiresAtMs)))return null;
  }else if(value.type==='message-unpin'){
   if(!dataFields)return null;
  }else if(value.type==='room-state'){
   if(dataFields?.kind!=='chat-settings')return null;
  }else if(value.type==='message-delete'){
   const id=record(value.data)?.messageId;if(!text(id,256)||!id||id.startsWith('automod_'))return null;
  }else if(value.type==='user-timeout'||value.type==='user-ban'){
   const name=record(value.user)?.username;if(!text(name,100)||!name)return null;
  }else if(value.type==='system'){
   if(publicProvider&&!['chat-clear-user','overlay-clear'].includes(String(dataFields?.kind)))return null;
   if(dataFields?.kind==='chat-clear-user'){
    if(!publicProvider||!text(dataFields.targetUserId,128)||!dataFields.targetUserId||value.user!==undefined)return null;
   }else if(dataFields?.kind==='identity-update'){
    const id=dataFields.messageId;
    if(!text(id,256)||!id||id.startsWith('automod_')||value.message!==undefined||value.user!==undefined)return null;
    // Validate identity updates, but the current overlay does not project them.
    if(dataFields.namePaint!==null&&!validNativePaint(dataFields.namePaint))return null;
   }
   if(dataFields?.kind==='overlay-clear')value.data={kind:'chat-clear'};
   if(!['chat-clear','chat-clear-user','overlay-clear','identity-update','host','user-unbanned'].includes(String(dataFields?.kind)))return null;
  }else return null;

  // Compact native artwork may have only the canonical URL; use it as the
  // single rendition rather than manufacture provider art or discard the row.
  const user=record(record(value.message)?.user);
  const badgeList=user?.badges;
  if(Array.isArray(badgeList))for(const badge of badgeList){
   const b=record(badge);if(b&&b.images===undefined&&image(b.url))b.images=[{url:b.url}];
  }
  return isChatEvent(value)?value:null;
 }catch{return null;}
}

type NativeStream=Pick<EventSource,'onopen'|'onmessage'|'onerror'|'addEventListener'|'removeEventListener'|'close'>;
interface FeedCallbacks{
 onEvent(event:ChatEvent):void;
 onState(state:ChatConnectionState):void;
 onFallback():void;
 onGap():void;
}
/** One owner, bounded startup and reconnect grace. No direct transport can
 * start before native has closed. Replay/state packets are not live actions. */
export function connectNativeFeed(endpoint:string,source:NativeSource,callbacks:FeedCallbacks,createStream:(url:string)=>NativeStream=url=>new EventSource(url)){
 let closed=false,stream:NativeStream|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
 const gap=()=>{if(!closed)callbacks.onGap();};
 const close=()=>{
  if(closed)return;closed=true;clear();
  if(stream){stream.onopen=null;stream.onmessage=null;stream.onerror=null;stream.removeEventListener('bridge-gap',gap);stream.close();}
 };
 const fallback=()=>{if(closed)return;close();callbacks.onFallback();};
 const schedule=(ms:number)=>{if(timer===undefined)timer=setTimeout(fallback,ms);};
 callbacks.onState('connecting');
 const safe=safeEndpoint(endpoint,source);
 if(!safe){schedule(0);return {close};}
 try{
  safe.searchParams.set('channel',nativeScope(source)!);
  stream=createStream(safe.href);
  stream.onopen=()=>{if(!closed){clear();callbacks.onState('connected');}};
  stream.onerror=()=>{if(!closed){callbacks.onState('reconnecting');schedule(5000);}};
  stream.onmessage=packet=>{
   if(closed||typeof packet.data!=='string')return;
   const event=parseNativeEvent(packet.data,source);if(event)callbacks.onEvent(event);
  };
  stream.addEventListener('bridge-gap',gap);
  schedule(3000);
 }catch{schedule(0);}
 return {close};
}
