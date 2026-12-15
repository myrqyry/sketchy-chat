import {useCallback,useEffect,useRef,useState} from 'react';
import type {ChatMessage} from '../types';
import {createVisualModerationBuffer} from '../utils/visualModerationBuffer';
import {readLargeEmoteCommand,LARGE_EMOTE_COOLDOWN,LARGE_EMOTE_DURATION,type LargeEmoteRequest} from '../utils/largeEmoteCommand';

const MAX_PREPARATION_MS=30000;
export function useLargeEmoteCommand(){
  const [largeEmote,setLargeEmote]=useState<LargeEmoteRequest|null>(null);
  const [pending]=useState(()=>createVisualModerationBuffer<ChatMessage>());
  const active=useRef<LargeEmoteRequest|null>(null);
  const ready=useRef(false);
  const deadline=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const dismiss=useCallback(()=>{
    if(timer.current!==null)clearTimeout(timer.current);
    timer.current=null;active.current=null;ready.current=false;setLargeEmote(null);
  },[]);
  const clearLargeEmote=useCallback(()=>{pending.clear();dismiss();deadline.current=0;},[dismiss,pending]);
  const cancelPendingLargeEmotes=useCallback(()=>pending.clear(),[pending]);
  useEffect(()=>()=>{pending.clear();if(timer.current!==null)clearTimeout(timer.current);},[pending]);
  const acceptLargeEmote=useCallback((message:ChatMessage,moderate=false)=>{
    const emote=readLargeEmoteCommand(message);
    if(!emote)return false;
    const show=()=>{
      const now=Date.now();
      if(active.current||now<deadline.current)return;
      deadline.current=now+LARGE_EMOTE_COOLDOWN;
      active.current={message,emote};ready.current=false;
      setLargeEmote(active.current);
      // A failed or unusually long conversion must not occupy the layer forever.
      timer.current=setTimeout(dismiss,MAX_PREPARATION_MS);
    };
    if(moderate)pending.hold(message,show);else show();
    return true;
  },[dismiss,pending]);
  const markLargeEmoteReady=useCallback((id:string)=>{
    if(active.current?.message.id!==id||ready.current)return;
    ready.current=true;
    if(timer.current!==null)clearTimeout(timer.current);
    deadline.current=Math.max(deadline.current,Date.now()+LARGE_EMOTE_COOLDOWN);
    timer.current=setTimeout(dismiss,LARGE_EMOTE_DURATION);
  },[dismiss]);
  const removeLargeEmoteWhere=useCallback((matches:(message:ChatMessage)=>boolean)=>{
    pending.cancelWhere(matches);
    if(active.current&&matches(active.current.message))dismiss();
  },[dismiss,pending]);
  return {largeEmote,acceptLargeEmote,clearLargeEmote,cancelPendingLargeEmotes,removeLargeEmoteWhere,markLargeEmoteReady};
}
