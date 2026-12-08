import { BadgeMap } from '../types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isBadgeKey = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && !Object.hasOwn(Object.prototype, value);

const isImageString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError';

export const loadBadges = async (channel: string, signal?: AbortSignal): Promise<BadgeMap> => {
  console.debug(`Loading badges for ${channel}...`);
  const map: BadgeMap = {};

  const processBadges = (data: unknown) => {
    if (!Array.isArray(data)) {
      console.warn('[badgeLoader] Received invalid badges payload:', data);
      return;
    }

    const sets: unknown[] = data;
    for (const set of sets) {
      if (!isRecord(set) || !isBadgeKey(set.set_id) || !Array.isArray(set.versions)) continue;
      const versions: unknown[] = set.versions;
      for (const version of versions) {
        if (!isRecord(version) || !isBadgeKey(version.id)) continue;
        const url = isImageString(version.image_url_2x) ? version.image_url_2x
          : isImageString(version.image_url_1x) ? version.image_url_1x : undefined;
        if (url === undefined) continue;
        // Skip malformed entries individually, preserving valid global and channel art.
        (map[set.set_id] ??= {})[version.id] = url;
      }
    }
  };

  try {
    // 1. Global Badges
    try {
      const res = await fetch('https://api.ivr.fi/v2/twitch/badges/global', { signal });
      if (!res.ok) throw new Error(`Global badges fetch failed: ${String(res.status)}`);
      const data: unknown = await res.json();
      processBadges(data);
    } catch (e) { if (!isAbortError(e)) console.error("Failed to load global badges", e); }

    // 2. Channel Badges (Subscriber, Bits, etc.)
    if (channel !== '') {
      try {
        const res = await fetch(`https://api.ivr.fi/v2/twitch/badges/channel?login=${channel}`, { signal });
        if (!res.ok) throw new Error(`Channel badges fetch failed: ${String(res.status)}`);
        const data: unknown = await res.json();
        processBadges(data);
      } catch (e) { if (!isAbortError(e)) console.error("Failed to load channel badges", e); }
    }

    console.debug(`Loaded badge sets: ${Object.keys(map).join(', ')}`);
  } catch (err) {
    if (!isAbortError(err)) console.error("Critical error loading badges:", err);
  }

  return map;
};
