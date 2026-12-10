import {describe,it,expect} from 'vitest';
import {readLargeEmoteCommand} from './largeEmoteCommand';
import type {ChatMessage} from '../types';
const msg=(content:string,parsedContent:ChatMessage['parsedContent']):ChatMessage=>({id:'a',username:'Fox',color:'#fff',content,message:content,parsedContent,badges:null,timestamp:1});
const emote={type:'emote' as const,src:'https://cdn.betterttv.net/emote/abc/3x',alt:'Cat'};
describe('large emote command',()=>{
 it('uses the already parsed emote and its modifiers, never an arbitrary URL',()=>{
  expect(readLargeEmoteCommand(msg('!bigemote Cat',[{type:'text',content:'!bigemote'},{type:'space'},emote]))).toEqual(emote);
  expect(readLargeEmoteCommand(msg('!BIGEMOTE Cat',[{type:'text',content:'!BIGEMOTE '},emote]))).toEqual(emote);
  expect(readLargeEmoteCommand(msg('!bigemote https://example.com/img',[{type:'text',content:'!bigemote https://example.com/img'}]))).toBeNull();
  expect(readLargeEmoteCommand(msg('!bigemote Cat Cat',[{type:'text',content:'!bigemote '},emote,emote]))).toBeNull();
  expect(readLargeEmoteCommand(msg('hello !bigemote Cat',[{type:'text',content:'hello !bigemote '},emote]))).toBeNull();
  expect(readLargeEmoteCommand(msg('!bigemote Cat hi',[{type:'text',content:'!bigemote '},emote,{type:'text',content:'hi'}]))).toBeNull();
 });
});
