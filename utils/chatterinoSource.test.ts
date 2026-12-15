import {afterEach,describe,expect,it,vi} from 'vitest';
import {discoverChatterino,parseNativeEvent,connectNativeFeed,nativeDiscoveryAllowed} from './chatterinoSource';
const source={platform:'twitch' as const,channel:'room'};
const endpoint='http://127.0.0.1:5220/events?token='+'a'.repeat(64);
const grant={service:'chatterino7-v1',version:1,channel:'twitch:room',endpoint,transport:'sse',readOnly:true};
const message={type:'message',origin:'live',platform:'twitch',channelName:'room',timestamp:1,message:{
 id:'native-1',platform:'twitch',channelName:'room',timestamp:1,text:'hello',user:{platform:'twitch',username:'ink'},fragments:[{type:'text',text:'hello'}],
}};
afterEach(()=>vi.useRealTimers());
describe('Chatterino native source',()=>{
 it('only discovers exact permitted rooms from the approved origin and port',async()=>{
  expect(nativeDiscoveryAllowed('https://myrqyry.github.io')).toBe(true);
  expect(nativeDiscoveryAllowed('http://localhost:3000')).toBe(false);
  const fetcher=vi.fn(()=>Promise.resolve(Response.json(grant)));
  expect(await discoverChatterino(source,undefined,fetcher)).toBe(endpoint);
  expect(fetcher).toHaveBeenCalledWith('http://127.0.0.1:5220/discover?channel=twitch%3Aroom',expect.objectContaining({credentials:'omit',redirect:'error',cache:'no-store'}));
  expect(await discoverChatterino(source,undefined,()=>Promise.resolve(Response.json({...grant,channel:'twitch:other'})))).toBeNull();
  expect(await discoverChatterino(source,undefined,()=>Promise.resolve(Response.json({...grant,endpoint:endpoint.replace('5220','5221')})))).toBeNull();
 });
 it('accepts scoped live chat and rejects cross-room, replay, invalid art and private messages',()=>{
  expect(parseNativeEvent(JSON.stringify(message),source)).toMatchObject(message);
  expect(parseNativeEvent(JSON.stringify({...message,channelName:'other'}),source)).toBeNull();
  expect(parseNativeEvent(JSON.stringify({...message,origin:'replay'}),source)).toBeNull();
  expect(parseNativeEvent(JSON.stringify({...message,message:{...message.message,id:'automod_1'}}),source)).toBeNull();
  const bad={...message,message:{...message.message,fragments:[{type:'emote',text:'x',emote:{id:'1',code:'x',url:'https://untrusted.example/x.png',provider:'twitch',zeroWidth:false},overlays:[],modifiers:[]}]}};
  expect(parseNativeEvent(JSON.stringify(bad),source)).toBeNull();
 });
 it('closes native before fallback, ignores late callbacks, cancels timeout on close',async()=>{
  vi.useFakeTimers();
  class Stream extends EventTarget {
   onopen:((event:Event)=>void)|null=null;
   onmessage:((event:MessageEvent)=>void)|null=null;
   onerror:((event:Event)=>void)|null=null;
   close=vi.fn();
  }
  const stream=new Stream(),fallback=vi.fn(),state=vi.fn(),event=vi.fn();
  const handle=connectNativeFeed(endpoint,source,{onEvent:event,onState:state,onFallback:fallback,onGap:vi.fn()},()=>stream);
  stream.onopen?.(new Event('open'));
  await vi.advanceTimersByTimeAsync(10000);
  expect(fallback).not.toHaveBeenCalled();
  stream.onmessage?.(new MessageEvent('message',{data:JSON.stringify(message)}));
  expect(event).toHaveBeenCalledOnce();
  stream.onerror?.(new Event('error'));
  await vi.advanceTimersByTimeAsync(5000);
  expect(stream.close).toHaveBeenCalledOnce();
  expect(fallback).toHaveBeenCalledOnce();
  expect(stream.close.mock.invocationCallOrder[0]).toBeLessThan(fallback.mock.invocationCallOrder[0]!);
  handle.close();
  await vi.advanceTimersByTimeAsync(10000);
  expect(fallback).toHaveBeenCalledOnce();
 });
});
