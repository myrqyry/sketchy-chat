import {act,renderHook} from '@testing-library/react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {useLargeEmoteCommand} from './useLargeEmoteCommand';
import type {ChatMessage} from '../types';
const command=(id:string):ChatMessage=>({id,username:'Fox',color:'#fff',content:'!bigemote Cat',message:'!bigemote Cat',parsedContent:[{type:'text',content:'!bigemote '},{type:'emote',src:'/preview/cat.png',alt:'Cat'}],badges:null,timestamp:1});
describe('large emote command lifecycle',()=>{
 afterEach(()=>vi.useRealTimers());
 it('keeps a single display, expires it, and bounds spam without blocking ordinary messages',()=>{
  vi.useFakeTimers();
  const {result,unmount}=renderHook(useLargeEmoteCommand);
  act(()=>{expect(result.current.acceptLargeEmote(command('one'))).toBe(true);expect(result.current.acceptLargeEmote(command('two'))).toBe(true);});
  expect(result.current.largeEmote?.message.id).toBe('one');
  act(()=>result.current.markLargeEmoteReady('one'));
  act(()=>{expect(result.current.acceptLargeEmote({...command('chat'),content:'hello'})).toBe(false);vi.advanceTimersByTime(6000);});
  expect(result.current.largeEmote).toBeNull();
  act(()=>{expect(result.current.acceptLargeEmote(command('three'))).toBe(true);});
  expect(result.current.largeEmote).toBeNull();
  act(()=>{vi.advanceTimersByTime(2000);result.current.acceptLargeEmote(command('four'));});
  expect(result.current.largeEmote?.message.id).toBe('four');
  act(()=>{result.current.removeLargeEmoteWhere(m=>m.id==='four');});
  expect(result.current.largeEmote).toBeNull();
  unmount();
 });
 it('holds preparation without cutting off a slow conversion and times out a stuck request',()=>{
  vi.useFakeTimers();
  const {result,unmount}=renderHook(useLargeEmoteCommand);
  act(()=>{result.current.acceptLargeEmote(command('slow'));vi.advanceTimersByTime(10000);});
  expect(result.current.largeEmote?.message.id).toBe('slow');
  act(()=>{result.current.acceptLargeEmote(command('spam'));result.current.markLargeEmoteReady('slow');vi.advanceTimersByTime(5999);});
  expect(result.current.largeEmote?.message.id).toBe('slow');
  act(()=>{vi.advanceTimersByTime(2001);});
  expect(result.current.largeEmote).toBeNull();
  act(()=>{result.current.acceptLargeEmote(command('stuck'));vi.advanceTimersByTime(30000);});
  expect(result.current.largeEmote).toBeNull();unmount();
 });

});
