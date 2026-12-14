import {useLargeEmoteCommand} from '../../hooks/useLargeEmoteCommand';
import {useState,useEffect,useCallback} from 'react';
import type {ChatMessage,AppSettings,SystemEvent} from '../../types';

// Only the transport boundary is replaced. App, store, renderers,
// stylesheet, settings preview and GSAP all run as in production.
export function useSketchyChat(_settings:AppSettings){
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [connected,setConnected]=useState(false);
  const [alert,setAlert]=useState<SystemEvent|null>(null);
  const {largeEmote,acceptLargeEmote,markLargeEmoteReady}=useLargeEmoteCommand();
  useEffect(()=>{
    const receive=(event:Event)=>{setConnected(true);setMessages((event as CustomEvent<ChatMessage[]>).detail.filter(message=>!acceptLargeEmote(message)));};
    const receiveAlert=(event:Event)=>{setConnected(true);setAlert((event as CustomEvent<SystemEvent>).detail);};
    window.addEventListener('fixture-chat',receive);
    window.addEventListener('fixture-alert',receiveAlert);
    return ()=>{window.removeEventListener('fixture-chat',receive);window.removeEventListener('fixture-alert',receiveAlert);};
  },[acceptLargeEmote]);
  const cullOffscreenMessages=useCallback((ids:string[])=>{setMessages(items=>items.filter(item=>!ids.includes(item.id)));},[]);
  const handleExpire=useCallback((id:string)=>{cullOffscreenMessages([id]);},[cullOffscreenMessages]);
  return {connected,largeEmote,markLargeEmoteReady,messages,retiringMessages:[],clearMessages:()=>{setMessages([]);},cullOffscreenMessages,
    alert,setAlert,badges:{},connectionState:connected?'connected':'idle',connectionError:null,latency:0,
    activeChannel:null,handleConnect:()=>Promise.resolve(),handleDisconnect:()=>Promise.resolve(),handleExpire};
}
