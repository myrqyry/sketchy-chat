import {
  fetchBttvBadgesForUserDetailed,
  fetchChatterinoBadgesForUserDetailed,
  fetchFfzBadgesForUserDetailed,
  fetchSevenTvUserCosmeticsDetailed,
  mergeBadges,
  kickRoleArtworkKey,
  kickRoleImageUrl,
  type BadgeRef,
  type Badge,
  type EnrichmentResult,
} from '@myrqyry/chatbus';

/** Keep badge CDNs on HTTPS and prefer the largest available resolution. */
export function badgeImageUrl(badge: Badge): string | undefined {
  const artwork = badge.images
    .filter(image => /^https:\/\//i.test(image.url))
    .sort((a, b) => (b.width ?? b.scale ?? 0) - (a.width ?? a.scale ?? 0))[0]?.url;
  return artwork ?? (kickRoleArtworkKey(badge) ? kickRoleImageUrl(badge.svgBody) : undefined);
}

/** Native role text is a truthful fallback, not invented provider artwork. */
export function nativeRoleFallbacks(refs: readonly BadgeRef[], badges: readonly Badge[]) {
  const seen = new Set(badges.filter(badge => badgeImageUrl(badge)).map(badge => badge.provider + ':' + badge.id.toLowerCase()));
  return refs.flatMap(ref => {
    const id = ref.id.toLowerCase();
    const key = ref.provider + ':' + id;
    if (seen.has(key)) return [];
    const count = ref.version && /^[1-9]\d{0,5}$/.test(ref.version) ? ' ' + ref.version : '';
    let label: string | undefined;
    if (ref.provider === 'kick') {
      if (id === 'moderator') label = 'MOD';
      if (id === 'verified') label = 'VERIFIED';
      if (id === 'subscriber') label = 'SUB' + count;
      if (id === 'sub_gifter') label = 'GIFT' + count;
    } else if (ref.provider === 'youtube') {
      if (id === 'owner') label = 'OWNER';
      if (id === 'moderator') label = 'MOD';
      if (id === 'member') label = 'MEMBER';
      if (id === 'verified') label = 'VERIFIED';
    }
    if (!label) return [];
    seen.add(key);
    return [{ key, label }];
  });
}

// Chatbus caches successful provider lookups by their own TTL. This map only
// deduplicates concurrent message requests; a failed provider is retried later.
const inFlight = new Map<string, Promise<Badge[]>>();

export function clearViewerBadgeCache(): void {
  inFlight.clear();
}

export function getViewerBadges(twitchUserId: string | undefined, username: string): Promise<Badge[]> {
  const id = twitchUserId?.trim();
  const login = username.trim().toLowerCase();
  if (!id && !login) return Promise.resolve([]);

  const key = JSON.stringify([id ?? '', login]);
  const current = inFlight.get(key);
  if (current) return current;

  const load = async (): Promise<Badge[]> => {
    const lookups: Promise<EnrichmentResult<Badge[]> | EnrichmentResult<{ badges: Badge[] }>>[] = [];
    if (id !== undefined && id !== '') lookups.push(fetchSevenTvUserCosmeticsDetailed(id), fetchChatterinoBadgesForUserDetailed(id));
    if (login.length > 0) {
      lookups.push(fetchBttvBadgesForUserDetailed(login));
      lookups.push(fetchFfzBadgesForUserDetailed(login));
    }
    const results = await Promise.allSettled(lookups);
    const groups = results.flatMap((result): Badge[][] => {
      if (result.status !== 'fulfilled' || !result.value.ok || !result.value.value) return [];
      const value = result.value.value;
      return [Array.isArray(value) ? value : value.badges];
    });
    return mergeBadges(...groups);
  };

  const pending = load().finally(() => {
    if (inFlight.get(key) === pending) inFlight.delete(key);
  });
  inFlight.set(key, pending);
  return pending;
}
