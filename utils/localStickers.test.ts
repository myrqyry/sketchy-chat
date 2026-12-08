import {describe,it,expect} from 'vitest';
import { normalizeLocalStickers, withLocalStickers } from './localStickers';
import { loadSettings, saveSettings } from './settingsStorage';
import { toSketchyChatMessage } from './chatbusAdapter';
import { buildChatMessage } from './buildChatMessage';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jSuoAAAAASUVORK5CYII=';
describe('local authored stickers',()=>{
 it('accepts bounded PNGs, rejects external URLs, SVGs, invalid aliases and duplicates',()=>{
  expect(normalizeLocalStickers([{code:':ink:',url:png},{code:':ink:',url:png},{code:'__proto__',url:png},{code:':svg:',url:'data:image/svg+xml;base64,abc'},{code:':remote:',url:'https://example.com/a.png'}])).toEqual([{code:':ink:',url:png}]);
 });
 it('preserves platform emote precedence and renders a complete alias without rewriting text',()=>{
  const stickers=[{code:':ink:',url:png}];
  expect(withLocalStickers({':ink:':{url:'https://example.com/native.png'}},stickers)[':ink:'].url).toContain('https:');
  const m=buildChatMessage({username:'viewer'},'hi :ink: there',{...DEFAULT_SETTINGS,localStickers:stickers},{});
  expect(m.parsedContent).toContainEqual(expect.objectContaining({type:'emote',src:png,alt:':ink:',isLocalSticker:true}));
  expect(m.parsedContent.some(n=>n.type==='text'&&n.content==='hi')).toBe(true);
 });
 it('retains valid local stickers across settings reload and rejects untrusted saved artwork',()=>{
  const stickers=[{code:':ink:',url:png},{code:':bad:',url:'https://example.com/bad.png'}];
  try {
   saveSettings({...DEFAULT_SETTINGS,localStickers:stickers});
   expect(loadSettings(DEFAULT_SETTINGS).localStickers).toEqual([{code:':ink:',url:png}]);
  } finally {localStorage.removeItem('scribble-settings-v2');}
 });
 it('recognizes a local alias in a Chatbus text fragment without overriding resolved provider art',()=>{
  const settings={...DEFAULT_SETTINGS,localStickers:[{code:':ink:',url:png}]};
  const raw={id:'m',text:':ink:',timestamp:123,user:{id:'u',username:'viewer',displayName:'Viewer'},fragments:[{type:'text',text:':ink:'}]} as Parameters<typeof toSketchyChatMessage>[0];
  expect(toSketchyChatMessage(raw,settings,{}).parsedContent).toContainEqual(expect.objectContaining({type:'emote',isLocalSticker:true,src:png}));
 });

});
