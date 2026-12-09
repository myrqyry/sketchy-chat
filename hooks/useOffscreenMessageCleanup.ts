import { useEffect, type RefObject } from 'react';

interface Options {
  boardRef: RefObject<HTMLDivElement | null>;
  activeIds: readonly string[];
  enabled: boolean;
  edge?: 'top'|'left';
  onCull: (ids: string[]) => void;
}

/**
 * Drop costly offscreen chat visuals only after they have moved well above
 * the live viewport. Preserve retirees for their exit effect. OBS overlays
 * are ephemeral; the UI doesn't retain an offscreen scrollback history.
 */
export function useOffscreenMessageCleanup({
  boardRef, activeIds, enabled, edge = 'top', onCull,
}: Options): void {
  useEffect(() => {
    const board = boardRef.current;
    if (!enabled || !board || activeIds.length === 0 ||
        typeof IntersectionObserver === 'undefined') return;

    const allowedIds = new Set(activeIds);
    const observer = new IntersectionObserver(entries => {
      const offscreen: string[] = [];
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.messageId;
        if (!id || !allowedIds.has(id) || entry.isIntersecting ||
            !entry.rootBounds) continue;
        const departed = edge === 'left'
          ? entry.boundingClientRect.right <= entry.rootBounds.left
          : entry.boundingClientRect.bottom <= entry.rootBounds.top;
        if (!departed) continue;
        offscreen.push(id);
      }
      if (offscreen.length > 0) onCull(offscreen);
    }, { root: board, rootMargin: edge === 'left' ? '0px 0px 0px 32px' : '32px 0px 0px 0px', threshold: 0 });

    board.querySelectorAll<HTMLElement>('.message-stack [data-message-id]').forEach(element => {
      if (element.dataset.messageId && allowedIds.has(element.dataset.messageId)) {
        observer.observe(element);
      }
    });
    return () => { observer.disconnect(); };
  }, [boardRef, activeIds, enabled, edge, onCull]);
}
