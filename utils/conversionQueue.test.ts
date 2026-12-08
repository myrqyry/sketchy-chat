import { describe, expect, it } from 'vitest';
import { createConversionQueue } from './conversionQueue';

describe('conversion queue', () => {
  it('bounds waiting work, runs FIFO, and releases a slot on rejection', async () => {
    const queue = createConversionQueue(1, 2);
    let finish: () => void = () => { throw new Error('Not initialized'); };
    const gate = new Promise<void>(resolve => { finish = resolve; });
    const order: number[] = [];
    const first = queue.submit(async () => { order.push(1); await gate; throw Error('failed'); });
    const second = queue.submit(() => { order.push(2); return Promise.resolve(2); });
    const third = queue.submit(() => { order.push(3); return Promise.resolve(3); });
    expect(queue.submit(() => Promise.resolve(4))).toBeNull();
    const failed = expect(first).rejects.toThrow('failed');
    finish();
    await failed;
    expect(await second).toBe(2);
    expect(await third).toBe(3);
    expect(order).toEqual([1, 2, 3]);
    expect(await queue.submit(() => Promise.resolve(5))).toBe(5);
  });
});
