import {useCallback,useEffect,useRef,useState} from 'react';
import type {ChatMessage} from '../types';
import {readLargeEmoteCommand,LARGE_EMOTE_COOLDOWN,LARGE_EMOTE_DURATION,type LargeEmoteRequest} from '../utils/largeEmoteCommand';

const MAX_PREPARATION_MS=30000;
export function useLargeEmoteCommand(){
  const [largeEmote,setLargeEmote]=useState<LargeEmoteRequest|null>(null);
  const active=useRef<LargeEmoteRequest|null>(null);
  const ready=useRef(false);
  const deadline=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const dismiss=useCallback(()=>{
    if(timer.current!==null)clearTimeout(timer.current);
    timer.current=null;active.current=null;ready.current=false;setLargeEmote(null);
  },[]);
  const clearLargeEmote=useCallback(()=>{dismiss();deadline.current=0;},[dismiss]);
  useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
  const acceptLargeEmote=useCallback((message:ChatMessage)=>{
    const emote=readLargeEmoteCommand(message);
    if(!emote)return false;
    const now=Date.now();
    if(active.current||now<deadline.current)return true;
    deadline.current=now+LARGE_EMOTE_COOLDOWN;
    active.current={message,emote};ready.current=false;
    setLargeEmote(active.current);
    // A failed or unusually long conversion must not occupy the layer forever.
    timer.current=setTimeout(dismiss,MAX_PREPARATION_MS);
    return true;
  },[dismiss]);
  const markLargeEmoteReady=useCallback((id:string)=>{
    if(active.current?.message.id!==id||ready.current)return;
    ready.current=true;
    if(timer.current!==null)clearTimeout(timer.current);
    deadline.current=Math.max(deadline.current,Date.now()+LARGE_EMOTE_COOLDOWN);
    timer.current=setTimeout(dismiss,LARGE_EMOTE_DURATION);
  },[dismiss]);
  const removeLargeEmoteWhere=useCallback((matches:(message:ChatMessage)=>boolean)=>{
    if(active.current&&matches(active.current.message))dismiss();
  },[dismiss]);
  return {largeEmote,acceptLargeEmote,clearLargeEmote,removeLargeEmoteWhere,markLargeEmoteReady};
}
