import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadBadges } from './badgeLoader';

describe('loadBadges', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('ignores non-array badge payloads from IVR', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ error: 'Not Found', status: 404 }),
    })));

    await expect(loadBadges('streamer')).resolves.toEqual({});
    expect(errorSpy).not.toHaveBeenCalled();
  });
  it('retains valid global and channel badges when malformed sets or versions are interleaved', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const global = [null, {set_id:'broken',versions:null}, {
      set_id:'subscriber', versions:[
        {id:'1',image_url_2x:'https://example.com/global.png'},
        null, {id:'bad',image_url_2x:42},
        {id:'2',image_url_1x:'https://example.com/fallback.png'},
      ],
    }, {set_id:'__proto__',versions:[{id:'polluted',image_url_1x:'bad'}]}];
    const channel = [{set_id:'subscriber',versions:[
      {id:'1',image_url_2x:'https://example.com/channel.png'},
      {id:'3',image_url_1x:'https://example.com/three.png'},
    ]}];
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(global)))
      .mockResolvedValueOnce(new Response(JSON.stringify(channel)));
    vi.stubGlobal('fetch', fetcher);
    const badges = await loadBadges('streamer');
    expect(badges).toEqual({subscriber:{
      '1':'https://example.com/channel.png',
      '2':'https://example.com/fallback.png',
      '3':'https://example.com/three.png',
    }});
    expect(Object.hasOwn(Object.prototype,'polluted')).toBe(false);
  });
});
