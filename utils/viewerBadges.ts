import {
  fetchBttvBadgesForUserDetailed,
  fetchFfzBadgesForUserDetailed,
  fetchSevenTvUserCosmeticsDetailed,
  mergeBadges,
  type Badge,
  type EnrichmentResult,
} from '@myrqyry/chatbus';

/** Keep badge CDNs on HTTPS and prefer the largest available resolution. */
export function badgeImageUrl(badge: Badge): string | undefined {
  return badge.images
    .filter(image => /^https:\/\//i.test(image.url))
    .sort((a, b) => (b.width ?? b.scale ?? 0) - (a.width ?? a.scale ?? 0))[0]?.url;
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
    if (id !== undefined && id !== '') lookups.push(fetchSevenTvUserCosmeticsDetailed(id));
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
