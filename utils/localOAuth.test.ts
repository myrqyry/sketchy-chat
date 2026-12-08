import {afterEach,describe,it,expect,vi} from 'vitest';
import {beginYouTubeLocalOAuth,getYouTubeLocalAccessToken,getYouTubeLocalOAuthStatus} from './localOAuth';
describe('local OAuth browser adapter',()=>{
 afterEach(()=>{vi.restoreAllMocks();history.replaceState({},'', '/');});
 it('reads local OAuth status and access tokens without persistence in the browser',async()=>{
  const fetcher=vi.fn()
   .mockResolvedValueOnce(new Response(JSON.stringify({configured:{youtube:true},connected:{youtube:true}}),{status:200}))
   .mockResolvedValueOnce(new Response(JSON.stringify({accessToken:'token-1'}),{status:200}));
  expect(await getYouTubeLocalOAuthStatus(fetcher)).toEqual({available:true,configured:true,connected:true});
  expect(await getYouTubeLocalAccessToken(fetcher)).toBe('token-1');
  expect(localStorage.length).toBe(0);
 });
 it('starts OAuth with a relative return target and navigates only to the host-provided authorization URL',async()=>{
  history.replaceState({},'', '/?platform=youtube&video=abc123XYZ_0&settings=true');
  const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({url:'https://accounts.google.com/o/oauth2/v2/auth?x=1'}),{status:200}));
  const navigate=vi.fn();
  await beginYouTubeLocalOAuth('/?platform=youtube&video=abc123XYZ_0&settings=true',fetcher,navigate);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({provider:'youtube',returnTo:'/?platform=youtube&video=abc123XYZ_0&settings=true'});
  expect(navigate).toHaveBeenCalledWith(expect.stringContaining('accounts.google.com'));
 });
});
