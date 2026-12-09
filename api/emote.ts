// Keep the Vercel function self-contained. Extensionless TypeScript imports
// from /api can fail in the deployed Node ESM runtime even when Vite builds.
const approved: Record<string, RegExp> = {
  'static-cdn.jtvnw.net': /^\/(?:emoticons|badges)\/[-\w./]+$/,
  'cdn.betterttv.net': /^\/emote\/[-\w./]+$/,
  'cdn.frankerfacez.com': /^\/(?:emote|badge)\/[-\w./]+$/,
  'cdn.7tv.app': /^\/emote\/[-\w./]+$/,
  'd2egosedh0nm8l.cloudfront.net': /^\/emotes\/[0-9]+\/fullsize$/,
  'cdn.7tv.gg': /^\/emote\/[-\w./]+$/,
};
function parseApprovedEmoteSource(input: string): URL | null {
  if (input.length < 18 || input.length > 700 ||
      /[\\\s#@]/.test(input) || /%2e|%2f|%5c|%00/i.test(input) ||
      /(?:^|\/)\.{1,2}(?:\/|\?|$)/.test(input.split('?')[0])) return null;
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      url.hash || !Object.hasOwn(approved, url.hostname) || !approved[url.hostname].test(url.pathname)) return null;
  if (url.search.length > 160 || /[\r\n]/.test(url.search)) return null;
  return url;
}

const MAX_BYTES = 2 * 1024 * 1024;
const PAGES_CORS = {'Access-Control-Allow-Origin':'https://myrqyry.github.io'};
const ERROR_HEADERS = {...PAGES_CORS,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const MIME = {
  png:'image/png', gif:'image/gif', jpeg:'image/jpeg', webp:'image/webp', avif:'image/avif',
} as const;

const detectImage = (bytes: Uint8Array): string | null => {
  if(bytes.length>=8 && bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71 &&
     bytes[4]===13 && bytes[5]===10 && bytes[6]===26 && bytes[7]===10) return MIME.png;
  const ascii=(a:number,b:number)=>String.fromCharCode(...bytes.subarray(a,b));
  if(bytes.length>=6 && /^(GIF87a|GIF89a)$/.test(ascii(0,6))) return MIME.gif;
  if(bytes.length>=3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return MIME.jpeg;
  if(bytes.length>=12 && ascii(0,4)==='RIFF' && ascii(8,12)==='WEBP') return MIME.webp;
  if(bytes.length>=16 && ascii(4,8)==='ftyp' && /^(avif|avis)$/.test(ascii(8,12))) return MIME.avif;
  return null;
};
const error = (status:number,message:string) =>
  new Response(message,{status,headers:ERROR_HEADERS});

export default {
  async fetch(request:Request):Promise<Response> {
    if(request.method !== 'GET') return error(405,'GET required');
    const input = new URL(request.url).searchParams.get('url');
    const source = input && parseApprovedEmoteSource(input);
    if (!source) return error(400,'Unsupported emote source');

    let upstream: Response;
    try {
      // Only host/path allowlisted HTTPS URLs. Do not forward cookies, credentials,
      // caller headers, or follow redirects to other destinations.
      upstream=await fetch(source.href,{
        method:'GET',redirect:'error',credentials:'omit',
        // Preserve the CDN's default codec choice; prioritizing WebP caused
        // BetterTTV to send a 3 MB WebP instead of its 1 MB original GIF.
        headers:{Accept:'*/*'},
        signal:AbortSignal.timeout(6500),
      });
    } catch { return error(502,'Emote origin unavailable'); }
    if(!upstream.ok) return error(502,'Emote origin rejected request');
    const length=Number(upstream.headers.get('content-length') ?? 0);
    if(Number.isFinite(length)&&length>MAX_BYTES){
      await upstream.body?.cancel().catch(()=>{});
      return error(413,'Emote exceeds size limit');
    }
    const claimedType=(upstream.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    const genericKick = source.hostname === 'd2egosedh0nm8l.cloudfront.net' && ['binary/octet-stream','application/octet-stream'].includes(claimedType);
    if(!genericKick && !Object.values(MIME).includes(claimedType as typeof MIME[keyof typeof MIME])){
      await upstream.body?.cancel().catch(()=>{});
      return error(415,'Unsupported emote media');
    }
    const reader=upstream.body?.getReader();
    if(!reader)return error(502,'Emote origin returned no body');
    let received=0;
    const chunks:Uint8Array[]=[];
    try {
      for(;;) {
        const {done,value}=await reader.read();
        if(done) break;
        received+=value.length;
        if(received>MAX_BYTES){
          await reader.cancel().catch(()=>{});
          return error(413,'Emote exceeds size limit');
        }
        chunks.push(value);
      }
    } catch { return error(502,'Emote body interrupted'); }
    const all=new Uint8Array(received);
    let offset=0;
    for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
    const detected=detectImage(all);
    if(!detected || (!genericKick && detected!==claimedType)) return error(415,'Invalid image data');
    return new Response(all,{
      status:200,
      headers:{
        ...PAGES_CORS,
        'Content-Type':detected,
        'Content-Length':String(received),
        'Cache-Control':'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
        'X-Content-Type-Options':'nosniff',
      },
    });
  },
};
