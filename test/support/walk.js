import { readLid } from '../../src/code/cards.js';
import { name } from '../../src/plan/plan.js';

/** @typedef {import('../../src/run.js').Run} Run */

/**
 * Follows the cards by hand, without clocks, trains or waiting. A second,
 * much simpler way to find out where a box ends up.
 * @param {Run} run @param {string} box
 * @returns {string} "B3/7" for building 3, floor 7, or "lost"
 */
export function walk({ city, lids, cards }, box) {
  const customer = city.customers.find((c) => c.id === box);
  const home = city.homes.find((h) => h.id === customer?.home);
  const lid = lids.get(box) ?? {};
  let point = name.platform(home?.station ?? '');
  for (let moves = 0; moves < 30; moves++) {
    const card = cards.cards.get(point);
    const found = card && readLid(card, lid);
    if (!found) return 'lost';
    const parts = found.to.split(':');
    if (found.to === name.here) point = point.replace('platform', 'share');
    else if (parts[0] === 'train') point = name.platform(parts[2] ?? '');
    else if (parts[0] === 'carrier') point = name.round(parts[1] ?? '');
    else {
      const floors = city.buildings.find((b) => b.id === parts[1])?.floors ?? 0;
      return found.floor !== null && found.floor <= floors ? `${parts[1]}/${found.floor}` : 'lost';
    }
  }
  return 'lost';
}
