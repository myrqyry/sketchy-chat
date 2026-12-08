import type {IncomingMessage,ServerResponse} from 'node:http';
import {resolve} from 'node:path';
import type {Plugin} from 'vite';
import type {OAuthProvider} from '../vendor/chatbus/src/index';
import {createLocalOAuth} from './oauth-local';

interface Client {clientId:string;clientSecret?:string}
type OAuthClients=Partial<Record<OAuthProvider,Client>>;

const json=(res:ServerResponse,status:number,body:unknown)=>{
 res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify(body));
};
const readJson=async(req:IncomingMessage)=>{
 let text='';for await(const chunk of req){text+=String(chunk);if(text.length>4096)throw new Error('Request too large');}
 if(!text)return {} as Record<string,unknown>;
 try{return JSON.parse(text) as Record<string,unknown>;}catch{throw new Error('Malformed JSON');}
};
export const isLoopbackHost=(host:string):boolean=>{
 try{
  const hostname=new URL(`http://${host}`).hostname.replace(/^\[|\]$/g,'').toLowerCase();
  return hostname==='localhost'||hostname==='127.0.0.1'||hostname==='::1';
 }catch{return false;}
};
export const safeReturnTo=(input:unknown):string=>{
 if(typeof input!=='string'||!input.startsWith('/')||input.startsWith('//')||input.length>2000)return '/?settings=true';
 return input;
};
const originFor=(req:IncomingMessage):string|null=>{
 const host=req.headers.host;if(!host||!isLoopbackHost(host))return null;
 return `http://${host}`;
};
const sameOriginPost=(req:IncomingMessage,origin:string):boolean=>{
 const supplied=req.headers.origin;
 return !supplied||supplied===origin;
};

export function createLocalOAuthPlugin(options:{root:string;clients:OAuthClients;file?:string}):Plugin{
 let oauth:ReturnType<typeof createLocalOAuth>|null=null;
 const getOAuth=()=>oauth??=createLocalOAuth({file:options.file??resolve(options.root,'.oauth-accounts.json'),clients:options.clients});
 const middleware=async(req:IncomingMessage,res:ServerResponse,next:()=>void)=>{
  const origin=originFor(req);
  const path=req.url?new URL(req.url,origin??'http://localhost').pathname:'';
  if(!path.startsWith('/api/oauth/')){next();return;}
  if(!origin){json(res,404,{error:'Local OAuth is available on loopback only'});return;}
  if(req.method==='POST'&&!sameOriginPost(req,origin)){json(res,403,{error:'Origin rejected'});return;}
  const auth=getOAuth();
  try{
   if(path==='/api/oauth/status'&&req.method==='GET'){
    json(res,200,{mode:'local',connected:auth.status(),configured:auth.configured()});return;
   }
   if(path==='/api/oauth/start'&&req.method==='POST'){
    const body=await readJson(req);const provider=body.provider;
    if(provider!=='youtube'){json(res,400,{error:'Unsupported OAuth provider'});return;}
    const redirectUri=origin+'/api/oauth/callback';
    const response=await auth.begin(provider,redirectUri,safeReturnTo(body.returnTo));
    json(res,200,{url:response.url});return;
   }
   if(path==='/api/oauth/callback'&&req.method==='GET'){
    const url=new URL(req.url??'',origin);
    const state=url.searchParams.get('state')??'';const code=url.searchParams.get('code')??'';
    if(url.searchParams.get('error')){res.writeHead(303,{location:'/?settings=true&oauth=failed','cache-control':'no-store'});res.end();return;}
    const provider=auth.providerForState(state);
    if(!provider){res.writeHead(303,{location:'/?settings=true&oauth=failed','cache-control':'no-store'});res.end();return;}
    const completed=await auth.complete(provider,state,code);
    const target=new URL(safeReturnTo(completed.returnTo),origin);
    target.searchParams.set('oauth','connected');
    target.searchParams.set('settings','true');
    res.writeHead(303,{location:target.pathname+target.search,'cache-control':'no-store'});res.end();return;
   }
   if(path==='/api/oauth/token'&&req.method==='GET'){
    const provider=new URL(req.url??'',origin).searchParams.get('provider');
    if(provider!=='youtube'){json(res,400,{error:'Unsupported OAuth provider'});return;}
    const token=await auth.accessToken(provider);
    if(!token){json(res,401,{error:'YouTube is not signed in'});return;}
    json(res,200,{accessToken:token});return;
   }
   if(path==='/api/oauth/disconnect'&&req.method==='POST'){
    const body=await readJson(req);const provider=body.provider;
    if(provider!=='youtube'){json(res,400,{error:'Unsupported OAuth provider'});return;}
    auth.disconnect(provider);json(res,200,{connected:auth.status()});return;
   }
   json(res,405,{error:'Unsupported OAuth request'});
  }catch(error){json(res,500,{error:error instanceof Error?error.message:'OAuth request failed'});}
 };
 return {
  name:'sketchy-local-oauth',
  configureServer(server){server.middlewares.use(middleware);},
  configurePreviewServer(server){server.middlewares.use(middleware);},
 };
}
