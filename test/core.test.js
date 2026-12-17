import assert from 'node:assert/strict';
import test from 'node:test';
import { clock } from '../src/core/clock.js';
import { distance, nearestFirst } from '../src/core/geometry.js';
import { TimeQueue } from '../src/core/queue.js';
import { Random } from '../src/core/random.js';

test('the queue hands out the earliest first, and ties in order', () => {
  const random = new Random(9);
  const queue = new TimeQueue();
  const items = Array.from({ length: 2000 }, (_, i) => ({ time: random.whole(0, 50), i }));
  for (const item of items) queue.push(item.time, item);
  const sorted = [...items].sort((a, b) => a.time - b.time || a.i - b.i);
  assert.deepEqual(items.map(() => queue.pop()?.item), sorted);
  assert.equal(queue.pop(), undefined);
});

test('clocks round down', () => {
  assert.equal(clock(9 * 60 + 5.99), '9:05');
  assert.equal(clock(13 * 60), '13:00');
});

test('a round visits every stop once, and its length includes the way back', () => {
  const random = new Random(4);
  const start = { x: 0, y: 0 };
  const stops = Array.from({ length: 30 }, () => ({ x: random.between(-1, 1), y: random.between(-1, 1) }));
  const { order, length } = nearestFirst(start, stops);
  assert.equal(new Set(order).size, 30);
  let total = 0;
  [...order, start].reduce((from, to) => ((total += distance(from, to)), to), start);
  assert.ok(Math.abs(total - length) < 1e-9);
  assert.deepEqual(nearestFirst(start, []), { order: [], length: 0 });
});
