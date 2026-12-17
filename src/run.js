/**
 * Everything in one go: plan the work, paint the lids, write the cards, run
 * the morning and judge it. The command line and the page both start here.
 * @typedef {import('./city/types.js').City} City
 * @typedef {import('./code/marks.js').MarkId} MarkId
 */

import { makeCards } from './code/cards.js';
import { ALL_MARKS, paintLids } from './code/marks.js';
import { makePlan } from './plan/plan.js';
import { runDay } from './sim/day.js';
import { judge } from './sim/judge.js';

/** @typedef {ReturnType<typeof runCity>} Run */

/** @param {City} city @param {{use?: readonly MarkId[], load?: number, timings?: Partial<import('./sim/timings.js').Timings>}} [options] */
export function runCity(city, { use = ALL_MARKS, load = 35, timings = {} } = {}) {
  const plan = makePlan(city, { load });
  const lids = paintLids(city, plan, use);
  const cards = makeCards(plan, lids, use);
  const { customers: _addresses, ...streets } = city;
  const day = runDay(streets, plan, lids, cards, timings);
  return { city, use, plan, lids, cards, day, result: judge(city, day, timings.lunch) };
}
