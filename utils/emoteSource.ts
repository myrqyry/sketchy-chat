import { getEmotePixelProxyUrl, parseApprovedEmoteSource } from '@myrqyry/chatbus/browser';
export { parseApprovedEmoteSource };

/** Static Pages reuses the shared restricted public endpoint; hosted/local
 * Sketchy retains its existing same-origin implementation. */
export function getEmoteProxyUrl(input: string): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  return getEmotePixelProxyUrl(input, import.meta.env.MODE === 'pages' ? 'public-pages' : 'same-origin');
}
