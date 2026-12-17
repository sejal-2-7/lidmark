/**
 * A queue that always hands back the earliest item. Items with the same time
 * come out in the order they went in, so a day runs the same way every time.
 * @template T
 */
export class TimeQueue {
  constructor() {
    /** @type {{time: number, order: number, item: T}[]} */
    this.heap = [];
    this.added = 0;
  }

  get size() {
    return this.heap.length;
  }

  /** @param {number} time @param {T} item */
  push(time, item) {
    const heap = this.heap;
    const entry = { time, order: this.added++, item };
    let i = heap.length;
    heap.push(entry);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const above = /** @type {typeof entry} */ (heap[parent]);
      if (!before(entry, above)) break;
      heap[i] = above;
      i = parent;
    }
    heap[i] = entry;
  }

  /** @returns {{time: number, item: T} | undefined} */
  pop() {
    const heap = this.heap;
    const first = heap[0];
    const last = heap.pop();
    if (!first || !last) return undefined;
    if (heap.length > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= heap.length) break;
        const right = heap[child + 1];
        if (right && before(right, /** @type {typeof last} */ (heap[child]))) child++;
        const below = /** @type {typeof last} */ (heap[child]);
        if (!before(below, last)) break;
        heap[i] = below;
        i = child;
      }
      heap[i] = last;
    }
    return first;
  }
}

/** @param {{time: number, order: number}} a @param {{time: number, order: number}} b */
function before(a, b) {
  return a.time < b.time || (a.time === b.time && a.order < b.order);
}
