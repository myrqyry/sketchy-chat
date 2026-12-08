/** Capacity-based visual retirement independent of React and GSAP.
 * Logical messages leave active immediately, but their existing visual can
 * finish an exit. Bulk moderation/clear removes both collections immediately;\n * a single-message delete can retain a bounded redacted exit.
 */
export interface MessageLifecycle<T extends { id: string }> {
  active: T[];
  retiring: T[];
}

function safeMax(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

export function trimMessagesWithRetirement<T extends { id: string }>(
  state: MessageLifecycle<T>,
  maxMessages: number,
): MessageLifecycle<T> {
  const max = safeMax(maxMessages);
  const overflow = Math.max(0, state.active.length - max);
  const removed = state.active.slice(0, overflow);
  return {
    active: overflow ? state.active.slice(overflow) : state.active,
    retiring: [...state.retiring, ...removed].slice(-max),
  };
}

export function appendMessageWithRetirement<T extends { id: string }>(
  state: MessageLifecycle<T>,
  message: T,
  maxMessages: number,
): MessageLifecycle<T> {
  // Provider IDs are expected to be stable. Never resurface a duplicate.
  if (state.active.some(item => item.id === message.id) ||
      state.retiring.some(item => item.id === message.id)) return state;
  return trimMessagesWithRetirement(
    { ...state, active: [...state.active, message] },
    maxMessages,
  );
}

export function removeMatchingMessages<T extends { id: string }>(
  state: MessageLifecycle<T>,
  predicate: (message: T) => boolean,
): MessageLifecycle<T> {
  return {
    active: state.active.filter(message => !predicate(message)),
    retiring: state.retiring.filter(message => !predicate(message)),
  };
}


/** Single-message moderation deletion: remove from active immediately,
 * but keep a bounded visual until its short redacted deletion effect finishes.
 * Unknown IDs and repeated delete events are no-ops.
 */
export function animateMessageDeletion<T extends { id: string }>(
  state: MessageLifecycle<T>,
  id: string,
  maxMessages: number,
  markDeleting: (message: T) => T,
): MessageLifecycle<T> {
  const activeIndex = state.active.findIndex(message => message.id === id);
  const retiringIndex = state.retiring.findIndex(message => message.id === id);
  if (activeIndex < 0 && retiringIndex < 0) return state;
  // A message already leaving for capacity or timeout must never be revived
  // by a late moderation event.
  if (activeIndex < 0) return removeMatchingMessages(state, message => message.id === id);
  return {
    active: state.active.filter(message => message.id !== id),
    retiring: [
      ...state.retiring.filter(message => message.id !== id),
      markDeleting(state.active[activeIndex]),
    ].slice(-safeMax(maxMessages)),
  };
}
