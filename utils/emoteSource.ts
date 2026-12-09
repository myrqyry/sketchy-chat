/** Strict public emote asset destinations. This is NOT a generic URL proxy. */
const approved: Record<string, RegExp> = {
  'static-cdn.jtvnw.net': /^\/(?:emoticons|badges)\/[-\w./]+$/,
  'cdn.betterttv.net': /^\/emote\/[-\w./]+$/,
  'cdn.frankerfacez.com': /^\/(?:emote|badge)\/[-\w./]+$/,
  'cdn.7tv.app': /^\/emote\/[-\w./]+$/,
  'd2egosedh0nm8l.cloudfront.net': /^\/emotes\/[0-9]+\/fullsize$/,
  'cdn.7tv.gg': /^\/emote\/[-\w./]+$/,
};
export function parseApprovedEmoteSource(input: string): URL | null {
  if (input.length < 18 || input.length > 700 ||
      /[\\\s#@]/.test(input) || /%2e|%2f|%5c|%00/i.test(input)) return null;
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      url.hash || !approved[url.hostname]?.test(url.pathname)) return null;
  if (url.search.length > 160 || /[\r\n]/.test(url.search)) return null;
  return url;
}
/** Static Pages reuses the restricted public endpoint, never a generic proxy. */
export function getEmoteProxyUrl(input: string): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  const url = parseApprovedEmoteSource(input);
  const endpoint = import.meta.env.MODE === 'pages' ? 'https://sketchy-chat.vercel.app/api/emote' : '/api/emote';
  return url ? endpoint + '?url=' + encodeURIComponent(url.href) : null;
}
