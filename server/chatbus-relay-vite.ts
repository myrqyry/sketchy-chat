import type {IncomingMessage, ServerResponse, Server as HttpServer} from 'node:http';
import type {Plugin,PreviewServer,ViteDevServer} from 'vite';
import {attachResolvedChatbusRelayServer,resolveLocalKickRelayConnection} from '../vendor/chatbus/src/relay/server';
import {RELAY_PROTOCOL_VERSION,type RelayConnectRequest} from '../vendor/chatbus/src/relay/protocol';
import {createCompanionRoomPool,resolveCompanionRoom,type StartRoom,type CompanionRoom} from '../vendor/chatbus/src/companion/rooms';
import {parseCompanionStreamerbotConfig,matchesStreamerbotRoom,type CompanionStreamerbotConfig} from '../vendor/chatbus/src/companion/streamerbot-config';
import {createNodeChatBus} from '../vendor/chatbus/src/platforms/youtube/innertube';
import {connectStreamerbot} from '../vendor/chatbus/src/platforms/streamerbot';

export const SKETCHY_RELAY_PLATFORMS=['kick','youtube','tiktok'] as const;
export function resolveSketchyRelayConnection(request:RelayConnectRequest){
 if(request.platform==='kick')return resolveLocalKickRelayConnection(request,true);
 if(request.platform==='twitch')throw Error('Platform not enabled on the local native relay; use browser Twitch');
 const room=resolveCompanionRoom(request);
 if(room.kind!=='native')throw Error('Invalid native room');
 return room.spec;
}

function loopback(req:IncomingMessage):boolean{
 const address=req.socket.remoteAddress;
 if(address!=='127.0.0.1'&&address!=='::1'&&address!=='::ffff:127.0.0.1')return false;
 try{
  const host=req.headers.host;if(!host)return false;
  const url=new URL('http://'+host);
  return !url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 }catch{return false;}
}

const startProvider=(config?:CompanionStreamerbotConfig):StartRoom=>async(room,signal,cb)=>{
 if(room.kind==='streamerbot'){
  if(!config||!matchesStreamerbotRoom(config,room.platform,room.target))throw Error('Streamer.bot room not configured');
  return connectStreamerbot({...config,signal,onStateChange:cb.onStateChange,onError:cb.onError,
   onEvent:event=>{if(event.origin==='live')cb.onEvent(event);}});
 }
 const bus=createNodeChatBus({onEvent:cb.onEvent,onError:cb.onError,onConnectionStateChange:s=>cb.onStateChange(s.state)});
 try{
  const handle=await bus.connect({...room.spec,options:{...room.spec.options,signal}} as typeof room.spec);
  return {close(){handle.close();bus.close();}};
 }catch(error){bus.close();throw error;}
};

/** Same-origin, loopback-only relay. One upstream session per canonical room. */
export function attachSketchyRelay(server:HttpServer,config?:CompanionStreamerbotConfig,start:StartRoom=startProvider(config)){
 const pool=createCompanionRoomPool(start);
 const platform=config?.platform??'twitch';
 const target=config?.platform==='youtube'?config.videoId:config?.channelName;
 const configuredRoom=config&&target?{platform,target}:undefined;
 let closed=false;
 const relay=attachResolvedChatbusRelayServer<CompanionRoom>({
  server,authorizeUpgrade:loopback,
  resolveConnection:request=>{
   if(configuredRoom&&matchesStreamerbotRoom(config,request.platform,request.target))return resolveCompanionRoom(request,config);
   if(request.platform==='kick'){
    const spec=resolveLocalKickRelayConnection(request,true);
    return {kind:'native',key:'kick:'+request.target.trim().toLowerCase(),spec};
   }
   return resolveCompanionRoom(request);
  },
  connect:(room,callbacks)=>Promise.resolve(pool.subscribe(room,callbacks)),
 });
 return {
  handleStatus(req:IncomingMessage,res:ServerResponse){
   if(req.url?.split('?')[0]!=='/api/chatbus/status')return false;
   const available=!closed&&loopback(req);
   const status=!available?404:req.method!=='GET'?405:200;
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   const platforms=[...new Set([...SKETCHY_RELAY_PLATFORMS,...(configuredRoom?[configuredRoom.platform]:[])])];
   res.end(JSON.stringify(status===200?{available:true,mode:'local',protocol:RELAY_PROTOCOL_VERSION,platforms,...(configuredRoom?{streamerbotRoom:configuredRoom}:{})}:{available:false}));
   return true;
  },
  close(){if(closed)return;closed=true;relay.close();pool.close();},
 };
}

export function createLocalChatbusRelayPlugin(rawConfig?:string):Plugin{
 const attach=(server:ViteDevServer|PreviewServer)=>{
  if(!server.httpServer)return;
  const relay=attachSketchyRelay(server.httpServer as HttpServer,parseCompanionStreamerbotConfig(rawConfig));
  server.middlewares.use((req,res,next)=>{if(!relay.handleStatus(req,res))next();});
  server.httpServer.once('close',()=>relay.close());
 };
 return {name:'sketchy-local-chatbus-relay',configureServer:attach,configurePreviewServer:attach};
}
