import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, ChatMessage, EmoteMap, SystemEvent } from '../types';
import { buildChatMessage } from '../utils/buildChatMessage';
import { seededRandom } from '../utils/seededRandom';
import { appendMessageWithRetirement, animateMessageDeletion, removeMatchingMessages, trimMessagesWithRetirement, type MessageLifecycle } from './messageLifecycle';
import { useLargeEmoteCommand } from './useLargeEmoteCommand';
import { useSyncRef } from './useSyncRef';

const ART: EmoteMap = {
  DemoCat: { url: import.meta.env.BASE_URL + 'preview/cat.png' },
  DemoStar: { url: import.meta.env.BASE_URL + 'preview/star.gif' },
};
const SAMPLES = [
  ['Inkling', '#e3a168', 'Hello chat! DemoCat ✨'],
  ['PaperMoon', '#a8a4e8', 'This is a longer message to check wrapping and readable handwritten text.'],
  ['TinyStar', '#67caa7', 'DemoStar DemoCat DemoStar'],
  ['MarginNote', '#ec98ba', 'WOW! 100% @SketchyDemo'],
  ['BluePencil', '#8ac4ed', 'A little note from the margins.'],
  ['SketchyDemo', '#d6b9f6', 'Hello again! DemoStar'],
] as const;
const empty = (): MessageLifecycle<ChatMessage> => ({ active: [], retiring: [] });
export type StageBackground = 'theme' | 'light' | 'dark' | 'checker';
type StageAlert = 'sub' | 'resub' | 'raid' | 'subgift' | 'submysterygift';

/** All synthetic state is owned by the editor; no provider or live history APIs. */
export function useStageSimulator(allowed: boolean, settings: AppSettings) {
  const [enabled, setEnabled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [background, setBackground] = useState<StageBackground>('theme');
  const [state, setState] = useState(empty);
  const [alert, setAlert] = useState<SystemEvent | null>(null);
  const sequence = useRef(0);
  const settingsRef = useSyncRef(settings);
  const alertTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { largeEmote, acceptLargeEmote, clearLargeEmote, markLargeEmoteReady } = useLargeEmoteCommand();
  const active = allowed && enabled;
  const limit = Math.max(1, Math.min(100, Math.floor(settings.maxMessages) || 1));
  const dismissAlert = useCallback(() => {
    if (alertTimer.current !== null) clearTimeout(alertTimer.current);
    alertTimer.current = null;
    setAlert(null);
  }, []);
  useEffect(() => () => {
    if (alertTimer.current !== null) clearTimeout(alertTimer.current);
  }, []);
  const clear = useCallback(() => {
    setState(empty());
    dismissAlert();
    clearLargeEmote();
  }, [dismissAlert, clearLargeEmote]);
  const stop = useCallback(() => {
    setEnabled(false);
    setPlaying(false);
    setBackground('theme');
    clear();
  }, [clear]);
  useEffect(() => { if (!allowed) stop(); }, [allowed, stop]);
  useEffect(() => {
    if (active) setState(previous => trimMessagesWithRetirement(previous, limit));
  }, [active, limit]);
  const makeMessage = useCallback((command = false) => {
    const index = sequence.current++;
    const [username, color, content] = SAMPLES[index % SAMPLES.length];
    return buildChatMessage({
      id: 'stage:' + String(index), username, color,
      badges: index % 3 === 0 ? { 'Sample badge': '1' } : null,
      subscriber: index % 3 === 0,
    }, command ? '!bigemote DemoCat' : content, settingsRef.current, ART);
  }, [settingsRef]);
  const add = useCallback(() => {
    if (!allowed) return;
    const message = makeMessage();
    setState(previous => appendMessageWithRetirement(previous, message, limit));
  }, [allowed, makeMessage, limit]);
  const start = useCallback(() => {
    if (!allowed) return;
    setEnabled(true);
    add();
  }, [allowed, add]);
  const burst = useCallback(() => {
    if (!allowed) return;
    const batch = Array.from({ length: 8 }, () => makeMessage());
    setState(previous => batch.reduce((next, message) => appendMessageWithRetirement(next, message, limit), previous));
  }, [allowed, makeMessage, limit]);
  const expire = useCallback((id: string) => {
    setState(previous => removeMatchingMessages(previous, message => message.id === id));
  }, []);
  const removeLatest = useCallback(() => {
    if (!allowed) return;
    const current = settingsRef.current;
    setState(previous => {
      const id = previous.active.at(-1)?.id;
      if (id === undefined) return previous;
      const selection = current.deleteAnimation;
      if (!current.animateScribble || selection === 'none' ||
          (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches))
        return removeMatchingMessages(previous, message => message.id === id);
      const style = selection === 'scribble' || selection === 'crumple' ? selection :
        seededRandom(id + ':moderation-delete') < .5 ? 'scribble' : 'crumple';
      return animateMessageDeletion(previous, id, limit, message => ({ ...message, deletionStyle: style }));
    });
  }, [allowed, settingsRef, limit]);
  const triggerAlert = useCallback((type: StageAlert) => {
    if (!allowed) return;
    dismissAlert();
    const id = 'stage:alert:' + String(sequence.current++);
    if (type === 'subgift') setAlert({id, type, user:'Inkling', recipient:'Inkling', gifter:'PaperMoon', message:'A little gift for you!', count:1});
    else if (type === 'submysterygift') setAlert({id, type, user:'PaperMoon', message:'Something for everyone!', count:25});
    else setAlert({ id, type, user: 'PaperMoon',
      message: type === 'sub' ? 'Sample subscription' : type === 'resub' ? 'Sample renewal' : 'Sample raid · 24 viewers',
      ...(type === 'raid' ? {count: 24} : type === 'resub' ? {count: 12, streakMonths: 12} : {}) });
    alertTimer.current = setTimeout(dismissAlert, 6000);
  }, [allowed, dismissAlert]);
  const bigEmote = useCallback(() => { if (allowed) acceptLargeEmote(makeMessage(true)); }, [allowed, acceptLargeEmote, makeMessage]);
  useEffect(() => {
    if (!active || !playing) return;
    const timer = setInterval(() => { if (!document.hidden) add(); }, 1200);
    return () => { clearInterval(timer); };
  }, [active, playing, add]);
  return { active, playing: active && playing, setPlaying, background, setBackground, start, stop, clear,
    add, burst, removeLatest, expire, triggerAlert, bigEmote,
    messages: state.active, retiring: state.retiring, alert, largeEmote, markLargeEmoteReady };
}
