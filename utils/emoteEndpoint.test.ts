import {afterEach,describe,expect,it,vi} from 'vitest';
import endpoint from '../api/emote';
describe('Pages restricted emote endpoint',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('allows the Pages origin to read validated public image bytes',async()=>{
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve(new Response(new Uint8Array([71,73,70,56,57,97]),{headers:{'Content-Type':'image/gif'}}))));
    const response=await endpoint.fetch(new Request('https://sketchy-chat.vercel.app/api/emote?url='+encodeURIComponent('https://cdn.betterttv.net/emote/abc/2x'),{headers:{Origin:'https://myrqyry.github.io'}}));
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://myrqyry.github.io');
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBeNull();
  });
  it('keeps unapproved destinations rejected',async()=>{
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
    const response=await endpoint.fetch(new Request('https://sketchy-chat.vercel.app/api/emote?url='+encodeURIComponent('https://example.com/private')));
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
