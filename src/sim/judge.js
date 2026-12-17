/**
 * The only place where what happened is compared with what should have
 * happened. The simulation itself never sees the addresses.
 * @typedef {import('../city/types.js').City} City
 * @typedef {import('./day.js').Day} Day
 * @typedef {'right' | 'late' | 'wrong' | 'set aside'} Verdict
 * @typedef {object} Result
 * @property {Map<string, Verdict>} verdicts
 * @property {Record<Verdict, number>} counts
 * @property {number} boxes
 * @property {number | null} last   when the last box reached the right desk
 */

import { TIMINGS } from './timings.js';

/** @param {City} city @param {Day} day @param {number} [lunch] @returns {Result} */
export function judge(city, day, lunch = TIMINGS.lunch) {
  /** @type {Map<string, Verdict>} */
  const verdicts = new Map();
  /** @type {Record<Verdict, number>} */
  const counts = { right: 0, late: 0, wrong: 0, 'set aside': 0 };
  /** @type {number | null} */
  let last = null;
  for (const c of city.customers) {
    const end = day.get(c.id)?.end;
    if (!end) throw new Error(`${c.id} disappeared.`);
    /** @type {Verdict} */
    let verdict = 'set aside';
    if ('building' in end) {
      if (end.building !== c.building || end.floor !== c.floor) verdict = 'wrong';
      else {
        verdict = end.time <= lunch ? 'right' : 'late';
        last = Math.max(last ?? 0, end.time);
      }
    }
    verdicts.set(c.id, verdict);
    counts[verdict]++;
  }
  return { verdicts, counts, boxes: city.customers.length, last };
}
