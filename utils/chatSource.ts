import {normalizeTikTokChannel} from '@myrqyry/chatbus';
import type { ChatSourcePlatform } from '../types';

export const CHAT_SOURCE_OPTIONS: ReadonlyArray<{value:ChatSourcePlatform;label:string}> = [
  {value:'twitch',label:'Twitch'},
  {value:'kick',label:'Kick'},
  {value:'youtube',label:'YouTube Live'},
  {value:'tiktok',label:'TikTok LIVE'},
];

export function normalizeYouTubeVideoId(input:string):string {
  const raw=input.trim();
  if(!raw)return '';
  const candidate=(()=>{
    try {
      const url=new URL(/^https?:\/\//i.test(raw)?raw:`https://${raw}`);
      const host=url.hostname.toLowerCase().replace(/^www\./,'');
      if(host==='youtu.be')return url.pathname.split('/').find(Boolean) ?? '';
      if(host==='youtube.com' || host==='m.youtube.com'){
        return url.searchParams.get('v') ?? url.pathname.match(/^\/(?:live|shorts)\/([^/?#]+)/)?.[1] ?? '';
      }
    } catch {/* plain video id */}
    return raw;
  })();
  return /^[A-Za-z0-9_-]{6,64}$/.test(candidate)?candidate:'';
}

export function sourceTarget(platform:ChatSourcePlatform,channel:string,youtubeVideoId:string):string {
  if(platform==='youtube')return normalizeYouTubeVideoId(youtubeVideoId);
  if(platform==='tiktok'){try{return normalizeTikTokChannel(channel);}catch{return '';}}
  return channel.trim().toLowerCase();
}
