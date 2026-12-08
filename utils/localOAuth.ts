export interface LocalOAuthStatus {
 available:boolean;
 configured:boolean;
 connected:boolean;
}
const isLoopbackHostname=(hostname:string)=>hostname==='localhost'||hostname==='127.0.0.1'||hostname==='::1';
export const localOAuthAvailable=():boolean=>typeof window!=='undefined'&&isLoopbackHostname(window.location.hostname);

export async function getYouTubeLocalOAuthStatus(fetcher:typeof fetch=fetch):Promise<LocalOAuthStatus>{
 if(!localOAuthAvailable())return {available:false,configured:false,connected:false};
 try{
  const response=await fetcher('/api/oauth/status',{cache:'no-store'});
  if(!response.ok)return {available:false,configured:false,connected:false};
  const body=await response.json() as {configured?:{youtube?:boolean};connected?:{youtube?:boolean}};
  return {available:true,configured:Boolean(body.configured?.youtube),connected:Boolean(body.connected?.youtube)};
 }catch{return {available:false,configured:false,connected:false};}
}
export async function beginYouTubeLocalOAuth(returnTo:string=window.location.pathname+window.location.search,fetcher:typeof fetch=fetch,navigate:(url:string)=>void=(url)=>{ window.location.assign(url); }):Promise<void>{
 const response=await fetcher('/api/oauth/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider:'youtube',returnTo})});
 const body=await response.json() as {url?:string;error?:string};
 if(!response.ok||!body.url)throw new Error(body.error||'Unable to start YouTube OAuth');
 navigate(body.url);
}
export async function getYouTubeLocalAccessToken(fetcher:typeof fetch=fetch):Promise<string|null>{
 if(!localOAuthAvailable())return null;
 try{
  const response=await fetcher('/api/oauth/token?provider=youtube',{cache:'no-store'});
  if(!response.ok)return null;
  const body=await response.json() as {accessToken?:string};
  return body.accessToken?.trim()||null;
 }catch{return null;}
}
export async function disconnectYouTubeLocalOAuth(fetcher:typeof fetch=fetch):Promise<void>{
 if(!localOAuthAvailable())return;
 const response=await fetcher('/api/oauth/disconnect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider:'youtube'})});
 if(!response.ok)throw new Error('Unable to disconnect YouTube OAuth');
}
