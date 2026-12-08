import type { ChatMode } from '../types';

export type ChatExitEdge = 'top' | 'left' | 'none';

export interface ChatExitEdgeFade {
  edge: ChatExitEdge;
  maskImage: string;
}

const clampFade = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(40, Math.round(value)));
};

/**
 * Resolve the viewport edge where old chat leaves the canvas.
 * Danmaku owns its own right-to-left travel and intentionally has no stack mask.
 */
export function resolveChatExitEdgeFade(mode: ChatMode, amount: number): ChatExitEdgeFade {
  const fade = clampFade(amount);
  if (fade <= 0 || mode === 'danmaku') return { edge: 'none', maskImage: '' };

  if (mode === 'horizontal') {
    return {
      edge: 'left',
      maskImage: `linear-gradient(to right, transparent 0%, #000 ${String(fade)}%, #000 100%)`,
    };
  }

  return {
    edge: 'top',
    maskImage: `linear-gradient(to bottom, transparent 0%, #000 ${String(fade)}%, #000 100%)`,
  };
}
