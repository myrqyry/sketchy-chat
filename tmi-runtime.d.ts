import 'tmi.js';
import type { ChatUserstate } from 'tmi.js';

// tmi.js 1.8.5 emits these signatures in lib/client.js (the published
// @types/tmi.js 1.8.6 declarations omit the message and maxreconnect).
declare module 'tmi.js' {
  interface Events {
    redeem(channel: string, username: string, rewardType: string, tags: ChatUserstate, message?: string): void;
    maxreconnect(): void;
  }
}
