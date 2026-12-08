// @vitest-environment node
import {describe,it,expect,vi} from 'vitest';
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLocalOAuth} from './oauth-local';

describe('Sketchy loopback OAuth ownership',()=>{
 it('uses a matching single-use state, persists restricted credentials, and refreshes access tokens',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sketchy-oauth-'));
  const file=join(dir,'accounts.json');
  try{
   const fake=vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({access_token:'access-1',refresh_token:'refresh-1',expires_in:0,token_type:'Bearer'})))
    .mockResolvedValueOnce(new Response(JSON.stringify({access_token:'access-2',expires_in:3600,token_type:'Bearer'})));
   const auth=createLocalOAuth({file,clients:{youtube:{clientId:'client-id',clientSecret:'client-secret'}},fetcher:fake});
   const begin=await auth.begin('youtube','http://127.0.0.1:3000/api/oauth/callback','/?platform=youtube&video=abc123XYZ_0&settings=true');
   await expect(auth.complete('youtube','wrong','code')).rejects.toThrow(/state/i);
   const retry=await auth.begin('youtube','http://127.0.0.1:3000/api/oauth/callback','/?platform=youtube&video=abc123XYZ_0&settings=true');
   const completed=await auth.complete('youtube',retry.state,'code');
   expect(completed.returnTo).toContain('platform=youtube');
   await expect(auth.complete('youtube',retry.state,'code')).rejects.toThrow(/state/i);
   expect(auth.status().youtube).toBe(true);
   expect(await auth.accessToken('youtube')).toBe('access-2');
   expect(JSON.parse(readFileSync(file,'utf8')).youtube.tokens.refreshToken).toBe('refresh-1');
   expect(statSync(file).mode & 0o777).toBe(0o600);
   auth.disconnect('youtube');
   expect(auth.status().youtube).toBe(false);
   expect(begin.url).toContain('accounts.google.com');
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
});
