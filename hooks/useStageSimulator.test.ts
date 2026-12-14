import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../components/SettingsPanel/constants';
import { useStageSimulator } from './useStageSimulator';

afterEach(() => { vi.useRealTimers(); });

describe('editor stage simulator', () => {
  it('creates bounded, uniquely identified local messages and retains overflow for exit', () => {
    const { result } = renderHook(() => useStageSimulator(true, {...DEFAULT_SETTINGS, maxMessages: 3}));
    act(() => { result.current.start(); });
    act(() => { result.current.burst(); });
    expect(result.current.active).toBe(true);
    expect(result.current.messages).toHaveLength(3);
    expect(result.current.retiring).toHaveLength(3);
    const ids = [...result.current.messages, ...result.current.retiring].map(message => message.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids.every(id => id.startsWith('stage:'))).toBe(true);
  });

  it('reuses moderation and large-emote handling without adding command text to chat', () => {
    const { result } = renderHook(() => useStageSimulator(true, {...DEFAULT_SETTINGS, deleteAnimation: 'scribble'}));
    act(() => { result.current.start(); result.current.add(); });
    const id = result.current.messages.at(-1)?.id;
    act(() => { result.current.removeLatest(); });
    expect(result.current.retiring.find(message => message.id === id)?.deletionStyle).toBe('scribble');
    act(() => { result.current.bigEmote(); });
    expect(result.current.largeEmote?.emote.src).toContain('preview/');
    expect(result.current.messages.some(message => message.content.startsWith('!bigemote'))).toBe(false);
  });

  it('stops and clears simulated events when leaving the editor or connecting', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({allowed}) => useStageSimulator(allowed, DEFAULT_SETTINGS), {initialProps: {allowed: true}});
    act(() => { result.current.start(); result.current.add(); result.current.triggerAlert('sub'); result.current.bigEmote(); });
    act(() => { result.current.setPlaying(true); });
    rerender({allowed: false});
    act(() => { vi.advanceTimersByTime(10000); });
    expect(result.current.active).toBe(false);
    expect(result.current.messages).toEqual([]);
    expect(result.current.alert).toBeNull();
    expect(result.current.largeEmote).toBeNull();
    expect(result.current.playing).toBe(false);
  });

  it('auto-play creates new messages only while running and alerts expire', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStageSimulator(true, DEFAULT_SETTINGS));
    act(() => { result.current.start(); result.current.setPlaying(true); result.current.triggerAlert('raid'); });
    expect(result.current.alert?.type).toBe('raid');
    act(() => { vi.advanceTimersByTime(6000); });
    expect(result.current.messages.length).toBeGreaterThan(0);
    expect(result.current.alert).toBeNull();
    act(() => { result.current.setPlaying(false); });
    const count = result.current.messages.length;
    act(() => { vi.advanceTimersByTime(6000); });
    expect(result.current.messages).toHaveLength(count);
  });
});
