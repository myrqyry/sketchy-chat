import {beginOAuth,exchangeOAuthCode,refreshOAuthToken,type OAuthProvider,type OAuthTokens,type OAuthFetcher} from '../vendor/chatbus/src/index';
import {readFileSync,writeFileSync,renameSync,chmodSync} from 'node:fs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {resolve} from 'node:path';

interface Client {clientId:string;clientSecret?:string}
interface Stored {tokens:OAuthTokens;expiresAt:number}
interface Pending {state:string;verifier?:string;redirectUri:string;returnTo:string;expiresAt:number}

export function createLocalOAuth(options:{file:string;clients:Partial<Record<OAuthProvider,Client>>;fetcher?:OAuthFetcher}){
 const file=resolve(options.file);
 const pending=new Map<OAuthProvider,Pending>();
 let accounts:Partial<Record<OAuthProvider,Stored>>={};
 try{accounts=JSON.parse(readFileSync(file,'utf8')) as typeof accounts;}catch{/* No prior credentials. */}
 const persist=()=>{
  const temporary=file+'.'+randomBytes(6).toString('hex')+'.tmp';
  writeFileSync(temporary,JSON.stringify(accounts),{mode:0o600,flag:'wx'});
  renameSync(temporary,file);chmodSync(file,0o600);
 };
 const configured=(provider:OAuthProvider)=>{
  const client=options.clients[provider];
  if(!client?.clientId)throw new Error(provider+' OAuth client is not configured');
  return client;
 };
 const safeEqual=(a:string,b:string)=>{
  const left=Buffer.from(a);const right=Buffer.from(b);
  return left.length===right.length&&timingSafeEqual(left,right);
 };
 return {
  configured:()=>({youtube:Boolean(options.clients.youtube?.clientId),twitch:Boolean(options.clients.twitch?.clientId&&options.clients.twitch?.clientSecret)}),
  status:()=>({youtube:Boolean(accounts.youtube?.tokens.accessToken),twitch:Boolean(accounts.twitch?.tokens.accessToken)}),
  providerForState:(state:string):OAuthProvider|null=>{
   for(const provider of ['youtube','twitch'] as const){
    const item=pending.get(provider);if(!item||Date.now()>item.expiresAt)continue;
    if(safeEqual(item.state,state))return provider;
   }return null;
  },
  async begin(provider:OAuthProvider,redirectUri:string,returnTo='/'){
   const client=configured(provider);
   const scopes=provider==='youtube'?['https://www.googleapis.com/auth/youtube.readonly']:['user:read:chat'];
   const request=await beginOAuth({provider,...client,redirectUri,scopes});
   pending.set(provider,{state:request.state,verifier:request.codeVerifier,redirectUri,returnTo,expiresAt:Date.now()+300_000});
   return {url:request.url,state:request.state};
  },
  async complete(provider:OAuthProvider,state:string,code:string){
   const item=pending.get(provider);pending.delete(provider);
   if(!item||Date.now()>item.expiresAt||!state||!code)throw new Error('OAuth state expired or invalid');
   if(!safeEqual(item.state,state))throw new Error('OAuth state mismatch');
   const tokens=await exchangeOAuthCode({provider,...configured(provider),redirectUri:item.redirectUri,code,
    ...(item.verifier?{codeVerifier:item.verifier}:{}),fetcher:options.fetcher});
   accounts[provider]={tokens,expiresAt:Date.now()+(tokens.expiresIn??3600)*1000};persist();
   return {returnTo:item.returnTo};
  },
  async accessToken(provider:OAuthProvider){
   const account=accounts[provider];if(!account)return null;
   if(account.expiresAt>Date.now()+60_000)return account.tokens.accessToken;
   if(!account.tokens.refreshToken)return null;
   const next=await refreshOAuthToken({provider,...configured(provider),refreshToken:account.tokens.refreshToken,fetcher:options.fetcher});
   accounts[provider]={tokens:{...next,refreshToken:next.refreshToken??account.tokens.refreshToken},expiresAt:Date.now()+(next.expiresIn??3600)*1000};persist();
   return next.accessToken;
  },
  disconnect(provider:OAuthProvider){if(provider==='youtube')delete accounts.youtube;else delete accounts.twitch;pending.delete(provider);persist();},
 };
}
