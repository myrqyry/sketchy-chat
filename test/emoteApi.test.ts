import { describe, expect, it, vi, afterEach } from 'vitest';
import emoteApi from '../api/emote';
const request = (source: string, method = 'GET') => new Request('https://sketchy-chat.vercel.app/api/emote?url='+encodeURIComponent(source), {method});
const PNG = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0,73,72,68,82]);
const GIF = Uint8Array.from([71,73,70,56,57,97,1,0,1,0]);

describe('restricted hosted emote proxy', () => {
  afterEach(()=>vi.unstubAllGlobals());
  it('serves image bytes from an exact provider host without credentials',async()=>{
    const upstream=vi.fn((_url: string, _options: RequestInit) =>
      Promise.resolve(new Response(PNG,{status:200,headers:{'Content-Type':'image/png','Content-Length':String(PNG.byteLength)}})));
    vi.stubGlobal('fetch',upstream);
    const response=await emoteApi.fetch(request('https://cdn.betterttv.net/emote/567b00c61ddbe1786688a633/2x'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=');
    expect(response.headers.get('Cache-Control')).toContain('max-age=86400');
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([...PNG]);
    const [,opts]=upstream.mock.calls[0];
    // Some CDNs negotiate an oversized WebP when WebP is preferred over GIF.
    expect(opts.headers).toMatchObject({Accept:'*/*'});
    expect(opts.redirect).toBe('error');
    expect(opts.credentials).toBe('omit');
    expect(opts.headers).not.toHaveProperty('cookie');
  });
  it.each([
    'https://evil.example/emote/123',
    'https://cdn.betterttv.net.evil.example/emote/123',
    'http://cdn.betterttv.net/emote/123',
    'https://127.0.0.1/emote/123',
    'https://user:password@cdn.betterttv.net/emote/123',
    'https://cdn.betterttv.net:8080/emote/123',
    'https://cdn.betterttv.net/admin',
    'https://cdn.betterttv.net/emote/%2e%2e/private',
    'https://cdn.betterttv.net/emote/abc#fragment',
  ])('rejects unsafe/unapproved destination %s',async url=>{
    const upstream=vi.fn();vi.stubGlobal('fetch',upstream);
    expect((await emoteApi.fetch(request(url))).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('accepts the exact native Kick CDN path and sniffs its octet-stream artwork',async()=>{
    vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve(new Response(PNG,{headers:{'Content-Type':'binary/octet-stream'}}))));
    const response=await emoteApi.fetch(request('https://d2egosedh0nm8l.cloudfront.net/emotes/37226/fullsize'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
  });
  it('blocks redirects and fake image responses',async()=>{
    const upstream=vi.fn().mockResolvedValueOnce(new Response(null,{status:302,headers:{Location:'http://127.0.0.1/'}}))
      .mockResolvedValueOnce(new Response('<html>bad</html>',{headers:{'Content-Type':'image/png'}}));
    vi.stubGlobal('fetch',upstream);
    const req=request('https://cdn.frankerfacez.com/emote/128054/2');
    expect((await emoteApi.fetch(req)).status).toBe(502);
    expect((await emoteApi.fetch(req)).status).toBe(415);
  });
  it('enforces size budget with or without Content-Length',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response(GIF,{headers:{'Content-Length':'9999999','Content-Type':'image/gif'}}))
      .mockResolvedValueOnce(new Response(new Uint8Array(2*1024*1024+5).fill(71),{headers:{'Content-Type':'image/gif'}})));
    const req=request('https://cdn.7tv.app/emote/sample/2x.gif');
    expect((await emoteApi.fetch(req)).status).toBe(413);
    expect((await emoteApi.fetch(req)).status).toBe(413);
  });
  it('rejects invalid method or missing URL',async()=>{
    expect((await emoteApi.fetch(request('https://cdn.betterttv.net/emote/abc','POST'))).status).toBe(405);
    expect((await emoteApi.fetch(new Request('https://sketchy-chat.vercel.app/api/emote'))).status).toBe(400);
  });
});
