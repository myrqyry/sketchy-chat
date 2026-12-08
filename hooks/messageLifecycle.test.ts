import { describe, expect, it } from 'vitest';
import {
  appendMessageWithRetirement,
  removeMatchingMessages,
  animateMessageDeletion,
  trimMessagesWithRetirement,
  type MessageLifecycle,
} from './messageLifecycle';

interface TestMessage { id: string; user: string }
const message = (id: string, user='viewer'): TestMessage => ({ id, user });
const blank = (): MessageLifecycle<TestMessage> => ({ active: [], retiring: [] });

describe('capacity retirement', () => {
  it('releases the oldest logical slot immediately but keeps its visual until exit completes', () => {
    let state=appendMessageWithRetirement(blank(),message('one'),2);
    state=appendMessageWithRetirement(state,message('two'),2);
    state=appendMessageWithRetirement(state,message('three'),2);
    expect(state.active.map(m=>m.id)).toEqual(['two','three']);
    expect(state.retiring.map(m=>m.id)).toEqual(['one']);
    state=removeMatchingMessages(state,m=>m.id==='one');
    expect(state.retiring).toEqual([]);
    expect(state.active.map(m=>m.id)).toEqual(['two','three']);
  });

  it('keeps a bounded retiring queue during a 45-message burst',()=>{
    let state=blank();
    for(let i=0;i<45;i++){
      state=appendMessageWithRetirement(state,message(String(i)),2);
      expect(state.active.length).toBeLessThanOrEqual(2);
      expect(state.retiring.length).toBeLessThanOrEqual(2);
    }
    expect(state.active.map(m=>m.id)).toEqual(['43','44']);
    expect(state.retiring.map(m=>m.id)).toEqual(['41','42']);
  });

  it('retires old messages when max is lowered without hiding current messages',()=>{
    let state=blank();
    for(let i=0;i<5;i++)state=appendMessageWithRetirement(state,message(String(i)),5);
    state=trimMessagesWithRetirement(state,2);
    expect(state.active.map(m=>m.id)).toEqual(['3','4']);
    expect(state.retiring.map(m=>m.id)).toEqual(['1','2']);
  });

  it('moderation deletes live and already-retiring messages immediately',()=>{
    let state=blank();
    state=appendMessageWithRetirement(state,message('a','banned'),2);
    state=appendMessageWithRetirement(state,message('b','okay'),2);
    state=appendMessageWithRetirement(state,message('c','banned'),2);
    state=removeMatchingMessages(state,m=>m.user==='banned');
    expect(state.active.map(m=>m.id)).toEqual(['b']);
    expect(state.retiring).toHaveLength(0);
  });

  it('keeps one deleted visual only until its exit callback, and never puts it back in active chat',()=> {
    let state=appendMessageWithRetirement(blank(),message('m1'),3);
    state=appendMessageWithRetirement(state,message('m2'),3);
    state=animateMessageDeletion(state,'m1',3,m=>({...m,deletionStyle:'scribble' as const}));
    expect(state.active.map(m=>m.id)).toEqual(['m2']);
    expect(state.retiring.map(m=>m.id)).toEqual(['m1']);
    expect(state.retiring[0]).toMatchObject({deletionStyle:'scribble'});
    // A second delete or an already-expiring message is removed immediately.
    state=animateMessageDeletion(state,'m1',3,m=>({...m,deletionStyle:'crumple' as const}));
    expect(state.retiring).toHaveLength(0);
    state=removeMatchingMessages(state,m=>m.id==='m1');
    expect(state.retiring).toHaveLength(0);
    expect(state.active.map(m=>m.id)).toEqual(['m2']);
  });

  it('honors the retiring budget during repeated deletes and ignores unknown IDs',()=>{
    let state=blank();
    for(let i=0;i<5;i++) state=appendMessageWithRetirement(state,message(String(i)),5);
    for(let i=0;i<5;i++) state=animateMessageDeletion(state,String(i),2,m=>({...m,deletionStyle:'crumple' as const}));
    expect(state.active).toHaveLength(0);
    expect(state.retiring).toHaveLength(2);
    const same=animateMessageDeletion(state,'missing',2,m=>m);
    expect(same).toBe(state);
  });

  it('a shortened max does not leave more retiring than live budget',()=>{
    let state=blank();
    for(let i=0;i<8;i++)state=appendMessageWithRetirement(state,message(String(i)),4);
    state=trimMessagesWithRetirement(state,1);
    expect(state.active.map(m=>m.id)).toEqual(['7']);
    expect(state.retiring.map(m=>m.id)).toEqual(['6']);
  });
});