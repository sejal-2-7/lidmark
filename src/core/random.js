/**
 * Repeatable random numbers. The same seed always gives the same city and the
 * same day, which is what makes a lost box something you can go back and find.
 */
export class Random {
  /** @param {number} seed */
  constructor(seed) {
    this.state = seed >>> 0;
  }

  /** A number from 0 up to, but not including, 1. */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** @param {number} low @param {number} high */
  between(low, high) {
    return low + (high - low) * this.next();
  }

  /** A whole number from low to high, both included. @param {number} low @param {number} high */
  whole(low, high) {
    return low + Math.floor(this.next() * (high - low + 1));
  }

  /** Bell-shaped around 0, usually between -2 and 2. */
  bell() {
    return this.next() + this.next() + this.next() + this.next() + this.next() + this.next() - 3;
  }

  /** @template T @param {readonly T[]} items @returns {T} */
  pick(items) {
    const item = items[Math.floor(this.next() * items.length)];
    if (item === undefined) throw new Error('Cannot pick from an empty list');
    return item;
  }

  /** An index, more likely where the weight is larger. @param {readonly number[]} weights */
  weighted(weights) {
    let total = 0;
    for (const w of weights) total += w;
    let left = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      left -= weights[i] ?? 0;
      if (left < 0) return i;
    }
    return weights.length - 1;
  }

  /** Shuffles the list in place. @template T @param {T[]} items */
  shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const a = /** @type {T} */ (items[i]);
      items[i] = /** @type {T} */ (items[j]);
      items[j] = a;
    }
    return items;
  }
}
