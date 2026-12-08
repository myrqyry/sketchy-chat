import type { EmoteMap, LocalSticker } from '../types';

export const MAX_STICKERS = 12;
export const MAX_STICKER_URL = 96000;
export const validStickerCode = (code: string) => /^:[a-zA-Z0-9_-]{1,24}:$/.test(code);

export function normalizeLocalStickers(input: unknown): LocalSticker[] {
  if (!Array.isArray(input)) return [];
  const result: LocalSticker[] = [];
  const codes = new Set<string>();
  const candidates: unknown[] = input.slice(0,64);
  for (const item of candidates) {
    if (result.length >= MAX_STICKERS) break;
    if (typeof item !== 'object' || item === null || !('code' in item) || !('url' in item) || typeof item.code !== 'string' || !validStickerCode(item.code) || codes.has(item.code)) continue;
    const url = item.url;
    if (typeof url !== 'string' || url.length > MAX_STICKER_URL || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(url)) continue;
    try {
      const bytes = atob(url.slice('data:image/png;base64,'.length, 'data:image/png;base64,'.length+32));
      if (bytes.length < 24 || bytes.slice(12,16) !== 'IHDR') continue;
      const dimension = (offset: number) => bytes.charCodeAt(offset)*16777216+bytes.charCodeAt(offset+1)*65536+bytes.charCodeAt(offset+2)*256+bytes.charCodeAt(offset+3);
      if (dimension(16)<1 || dimension(16)>128 || dimension(20)<1 || dimension(20)>128) continue;
    } catch { continue; }
    result.push({code:item.code,url}); codes.add(item.code);
  }
  return result;
}

// Settings updates replace the array. Validate each immutable list only once
// instead of scanning PNG payloads again for every chat message.
const stickerMaps = new WeakMap<object, EmoteMap>();
export function withLocalStickers(emotes: EmoteMap, stickers: unknown): EmoteMap {
  if (!Array.isArray(stickers) || !stickers.length) return emotes;
  let local = stickerMaps.get(stickers);
  if (!local) {
    local = Object.fromEntries(normalizeLocalStickers(stickers).map(s=>[s.code,{url:s.url,isLocalSticker:true}]));
    stickerMaps.set(stickers, local);
  }
  return {...local,...emotes};
}

/** Decode only local PNG input and re-encode a bounded raster, never SVG markup. */
export async function importSticker(file: File, code: string): Promise<LocalSticker> {
  if (!validStickerCode(code)) throw new Error('Use an alias like :ink: (1–24 letters, digits, underscores or dashes).');
  if (file.type !== 'image/png' || file.size > 2*1024*1024) throw new Error('Choose a PNG no larger than 2 MB.');
  const header = new Uint8Array(await file.slice(0,24).arrayBuffer());
  if (header.length!==24 || ![137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v)) throw new Error('Invalid PNG.');
  const view = new DataView(header.buffer);
  const width=view.getUint32(16),height=view.getUint32(20);
  if (!width||!height||width>2048||height>2048) throw new Error('PNG dimensions must be at most 2048 × 2048.');
  const image=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,128/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Canvas unavailable.');
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const sticker=normalizeLocalStickers([{code,url:canvas.toDataURL('image/png')}]).at(0);
    if(!sticker)throw new Error('Sticker exceeds the local size limit.');
    return sticker;
  } finally { image.close(); }
}
