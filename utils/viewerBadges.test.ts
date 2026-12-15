import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearBadgeCaches, clearSevenTvUserCosmeticsCache } from '@myrqyry/chatbus';
import { badgeImageUrl, clearViewerBadgeCache, getViewerBadges } from './viewerBadges';

const urlOf = (url: RequestInfo | URL): string =>
  typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;

describe('viewer badge enrichment', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearBadgeCaches();
    clearSevenTvUserCosmeticsCache();
    clearViewerBadgeCache();
  });

  it('combines real Chatbus 7TV, BTTV, FFZ and Chatterino identity badges and coalesces concurrent messages', async () => {
    const fetcher = vi.fn((url: RequestInfo | URL): Promise<Response> => {
      const path = urlOf(url);
      if (path.includes('/users/twitch/42')) {
        return Promise.resolve(new Response(JSON.stringify({ id: 'seven-user', user: {
          id: 'seven-user', username: 'viewer', style: { badge_id: '7badge' },
        } }), { status: 200 }));
      }
      if (path.endsWith('/v3/gql')) {
        return Promise.resolve(new Response(JSON.stringify({ data: { cosmetics: { paints: [], badges: [
          { id: '7badge', name: '7TV supporter', host: {
            url: '//cdn.7tv.app/badge/7badge',
            files: [{ name: '2x.webp', width: 64, height: 64 }],
          } },
        ] } } }), { status: 200 }));
      }
      if (path.includes('betterttv.net/3/cached/badges')) {
        return Promise.resolve(new Response(JSON.stringify([
          { id: 'b1', name: 'Viewer', badge: { svg: '//cdn.betterttv.net/badge/b1.svg' } },
        ]), { status: 200 }));
      }
      if (path.includes('frankerfacez.com/v1/badges')) {
        return Promise.resolve(new Response(JSON.stringify({ badges: [
          { id: 3, name: 'FFZ Supporter', urls: { '1': '//cdn.frankerfacez.com/badge/3.png' } },
        ], users: { '3': ['viewer'] } }), { status: 200 }));
      }
      if (path === 'https://api.chatterino.com/badges') {
        return Promise.resolve(new Response(JSON.stringify({badges:[{tooltip:'Chatterino supporter',image1:'https://example.com/chatterino.png',users:['42']}]}),{status:200}));
      }
      throw new Error('Unexpected URL ' + path);
    });
    vi.stubGlobal('fetch', fetcher);

    const [first, second] = await Promise.all([
      getViewerBadges('42', 'Viewer'),
      getViewerBadges('42', 'Viewer'),
    ]);
    expect(first).toEqual(second);
    expect(first.map(badge => badge.provider)).toEqual(['7tv', 'chatterino', 'bttv', 'ffz']);
    expect(first[0].images[0].url).toBe('https://cdn.7tv.app/badge/7badge/2x.webp');
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(await getViewerBadges('42', 'Viewer')).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(5);
  });

  it('chooses a safe, high-resolution badge asset for the existing sketchy renderer', () => {
    expect(badgeImageUrl({
      id: 'badge', provider: '7tv', scope: 'user', images: [
        { url: 'http://not-secure.example/badge.png', width: 120 },
        { url: 'https://example.com/1x.png', width: 32 },
        { url: 'https://example.com/2x.png', width: 64 },
      ],
    })).toBe('https://example.com/2x.png');
    expect(badgeImageUrl({
      id: 'unsafe', provider: 'bttv', scope: 'user',
      images: [{ url: 'javascript:alert(1)' }],
    })).toBeUndefined();
  });

  it('uses only sanitized provider-confirmed Kick vector artwork and rejects unsafe bodies', () => {
    const badge={id:'moderator',provider:'kick' as const,scope:'native' as const,images:[]};
    expect(badgeImageUrl({...badge,svgBody:'<path d="M1 1H19V19Z" fill="#fff"/>'})).toMatch(/^data:image\/svg\+xml,/);
    expect(badgeImageUrl({...badge,svgBody:'<script>alert(1)</script>'})).toBeUndefined();
    expect(badgeImageUrl({...badge,provider:'7tv',svgBody:'<path d="M1 1H19V19Z" fill="#fff"/>'})).toBeUndefined();
  });

  it('keeps successful providers after a partial failure and retries the failed one', async () => {
    let fail7tv = true;
    const fetcher = vi.fn((url: RequestInfo | URL): Promise<Response> => {
      const path = urlOf(url);
      if (path.includes('/users/twitch/43')) {
        if (fail7tv) return Promise.resolve(new Response('{}', { status: 503 }));
        return Promise.resolve(new Response('{}', { status: 404 }));
      }
      if (path.includes('betterttv.net')) {
        return Promise.resolve(new Response(JSON.stringify([
          { id: 'b1', name: 'Viewer', badge: { svg: 'https://cdn.example/b1.svg' } },
        ]), { status: 200 }));
      }
      if (path.includes('frankerfacez.com')) return Promise.resolve(new Response(JSON.stringify({ badges: [], users: {} }), { status: 200 }));
      throw new Error('Unexpected URL ' + path);
    });
    vi.stubGlobal('fetch', fetcher);
    const first = await getViewerBadges('43', 'Viewer');
    expect(first.map(badge => badge.provider)).toEqual(['bttv']);
    const initial7tvAttempts = fetcher.mock.calls.filter(([url]) => urlOf(url).includes('/users/twitch/43')).length;
    fail7tv = false;
    await getViewerBadges('43', 'Viewer');
    expect(fetcher.mock.calls.filter(([url]) => urlOf(url).includes('/users/twitch/43'))).toHaveLength(initial7tvAttempts + 1);
  });
});
