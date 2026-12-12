import type {Plugin,PreviewServer,ViteDevServer} from 'vite';
import {attachLocalKickRelay,resolveLocalKickRelayConnection} from '../vendor/chatbus/src/relay/server';
import type {RelayConnectRequest} from '../vendor/chatbus/src/relay/protocol';

import {parseCompanionStreamerbotConfig} from '../vendor/chatbus/src/companion/streamerbot-config';

export const SKETCHY_RELAY_PLATFORMS=['kick'] as const;
export const resolveSketchyRelayConnection=(request:RelayConnectRequest)=>resolveLocalKickRelayConnection(request,true);

export function createLocalChatbusRelayPlugin(rawConfig?:string):Plugin{
 const attach=(server:ViteDevServer|PreviewServer)=>{
  if(!server.httpServer)return;
  const relay=attachLocalKickRelay({
   server:server.httpServer as Parameters<typeof attachLocalKickRelay>[0]['server'],
   emitInitialHistory:true,
   streamerbot:parseCompanionStreamerbotConfig(rawConfig),
  });
  server.middlewares.use((req,res,next)=>{if(!relay.handleStatus(req,res))next();});
  server.httpServer.once('close',()=>{ relay.close(); });
 };
 return {name:'sketchy-local-chatbus-relay',configureServer:attach,configurePreviewServer:attach};
}
