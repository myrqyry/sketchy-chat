import {describe,expect,it,vi,afterEach} from 'vitest';
import {getEmoteProxyUrl,parseApprovedEmoteSource} from './emoteSource';
describe('emote proxy URL safety',()=>{
  afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
  it.each([
    'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0',
    'https://static-cdn.jtvnw.net/badges/v1/123/2',
    'https://cdn.betterttv.net/emote/123abc/2x.gif',
    'https://cdn.frankerfacez.com/emote/128054/2',
    'https://cdn.7tv.app/emote/abcd/2x.webp',
    'https://d2egosedh0nm8l.cloudfront.net/emotes/4148074/fullsize',
  ])('allows real CDN asset paths %s',url=>{
    expect(parseApprovedEmoteSource(url)?.href).toBe(url);
  });
  it.each([
    'https://cdn.7tv.app.evil.net/emote/id/2x.webp',
    'https://d2egosedh0nm8l.cloudfront.net/emotes/abc/fullsize',
    'https://d2egosedh0nm8l.cloudfront.net/private',
    'http://cdn.7tv.app/emote/id/2x.webp',
    'https://cdn.frankerfacez.com/anything/else',
    'https://cdn.betterttv.net/emote/abc%2Fprivate/2x',
    'https://cdn.7tv.app/emote/%2e%2e/secret',
  ])('rejects unsafe sources %s',url=>{ expect(parseApprovedEmoteSource(url)).toBeNull(); });
  it('uses the existing restricted Vercel endpoint in the Pages build',()=>{
    vi.stubEnv('MODE','pages');
    const source='https://cdn.betterttv.net/emote/abcdef/2x.gif';
    expect(getEmoteProxyUrl(source)).toBe('https://sketchy-chat.vercel.app/api/emote?url='+encodeURIComponent(source));
    expect(getEmoteProxyUrl('https://example.com/private')).toBeNull();
  });
  it('uses the same restricted endpoint in local and hosted previews',()=>{
    vi.stubGlobal('window',{location:{hostname:'sketchy-chat.vercel.app'}});
    const original='https://cdn.betterttv.net/emote/abcdef/2x.gif';
    expect(getEmoteProxyUrl(original)).toBe('/api/emote?url='+encodeURIComponent(original));
    expect(getEmoteProxyUrl('http://localhost/private')).toBeNull();
    vi.stubGlobal('window',{location:{hostname:'localhost'}});
    expect(getEmoteProxyUrl(original)).toBe('/api/emote?url='+encodeURIComponent(original));
  });
});
