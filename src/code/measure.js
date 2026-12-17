/**
 * How good a code is, in the two things it costs: paint and memory.
 */

import { kindOf } from './cards.js';

/**
 * @typedef {'platform' | 'share' | 'round'} Kind
 * @typedef {object} Load
 * @property {Kind} kind
 * @property {number} points     how many cards of this kind there are
 * @property {number} most       rows on the longest card
 * @property {string} worst      which card that is
 * @property {number} typical    rows on the middle card
 * @property {number} piles      piles on the longest card: no code could need fewer rows than this
 */

/** @param {import('./cards.js').Cards} cards @returns {Load[]} */
export function measureMemory({ cards }) {
  return /** @type {Kind[]} */ (['platform', 'share', 'round']).flatMap((kind) => {
    const own = [...cards.values()].filter((c) => kindOf(c.point) === kind).sort((a, b) => a.rows.length - b.rows.length);
    const worst = own.at(-1);
    const middle = own[Math.floor((own.length - 1) / 2)];
    if (!worst || !middle) return [];
    return [{ kind, points: own.length, most: worst.rows.length, worst: worst.point, typical: middle.rows.length, piles: worst.piles }];
  });
}

/**
 * Marks that somebody looks at on the way to the office. The others are only
 * paint for now.
 * @param {import('./cards.js').Cards} cards
 */
export function marksRead({ cards }) {
  /** @type {Set<import('./marks.js').MarkId>} */
  const read = new Set();
  for (const card of cards.values()) for (const mark of card.reads) read.add(mark);
  return read;
}
