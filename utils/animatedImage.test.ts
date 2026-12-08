import { describe,expect,it } from 'vitest';
import { isAnimatedWebp } from './animatedImage';

const header=(animated:boolean)=>{
 const bytes=new Uint8Array(30);
 for(const [offset,text] of [[0,'RIFF'],[8,'WEBP'],[12,'VP8X']] as const)
   for(let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);
 bytes[20]=animated?2:0;
 return bytes.buffer;
};

describe('animated WebP detection',()=>{
 it('recognizes VP8X animation metadata before extracting a static frame',()=>{
   expect(isAnimatedWebp(header(true))).toBe(true);
   expect(isAnimatedWebp(header(false))).toBe(false);
 });
 it('does not mistake malformed or unrelated data for animated media',()=>{
   expect(isAnimatedWebp(new Uint8Array(3).buffer)).toBe(false);
   expect(isAnimatedWebp(new Uint8Array(30).buffer)).toBe(false);
 });
});
