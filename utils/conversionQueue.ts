/** Bound expensive cold artwork requests. Cache hits never enter this queue. */
export function createConversionQueue(maxActive: number, maxWaiting: number) {
  let active = 0;
  const waiting: Array<() => void> = [];
  const pump = () => {
    while (active < maxActive && waiting.length > 0) {
      const start = waiting.shift();
      if (start !== undefined) start();
    }
  };
  return {
    submit<T>(work: () => Promise<T>): Promise<T> | null {
      if (active >= maxActive && waiting.length >= maxWaiting) return null;
      return new Promise<T>((resolve, reject) => {
        const start = () => {
          active++;
          void Promise.resolve().then(work).then(resolve, reject).finally(() => {
            active--;
            pump();
          });
        };
        waiting.push(start);
        pump();
      });
    },
  };
}
