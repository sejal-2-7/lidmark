/**
 * Which train to take. For every destination, each station has one answer:
 * take this line and get off there. The answer depends only on where the box
 * is now, never on where it came from, because the person sorting boxes on a
 * platform cannot know that either.
 * @typedef {import('./types.js').City} City
 * @typedef {{line: string, station: string}} Step Take this line and get off at this station.
 */

import { distance } from '../core/geometry.js';

/**
 * @param {City} city
 * @returns {Map<string, Map<string, Step>>} destination, then current station
 */
export function findRoutes(city) {
  const at = new Map(city.stations.map((s) => [s.id, s]));

  /** Every ride that needs no change. @type {{from: string, to: string, line: string, length: number}[]} */
  const rides = [];
  for (const line of city.lines) {
    const calls = line.stations.map((s) => /** @type {NonNullable<ReturnType<typeof at.get>>} */ (at.get(s)));
    let along = 0;
    const marks = calls.map((s, i) => {
      const previous = calls[i - 1];
      if (previous) along += distance(previous, s);
      return along;
    });
    calls.forEach((from, i) => {
      calls.forEach((to, j) => {
        if (i !== j) rides.push({ from: from.id, to: to.id, line: line.id, length: Math.abs((marks[i] ?? 0) - (marks[j] ?? 0)) });
      });
    });
  }
  /** @type {Map<string, typeof rides>} */
  const ridesTo = new Map();
  for (const ride of rides) {
    const known = ridesTo.get(ride.to);
    if (known) known.push(ride);
    else ridesTo.set(ride.to, [ride]);
  }

  /** @type {Map<string, Map<string, Step>>} */
  const routes = new Map();
  for (const goal of city.stations) routes.set(goal.id, routesTo(goal.id, ridesTo));
  return routes;
}

/**
 * Works outwards from the destination. Fewest trains first, then least distance.
 * @param {string} goal
 * @param {Map<string, {from: string, to: string, line: string, length: number}[]>} ridesTo
 */
function routesTo(goal, ridesTo) {
  /** @type {Map<string, Step>} */
  const steps = new Map();
  let reached = new Map([[goal, 0]]);
  const done = new Set([goal]);
  while (reached.size > 0) {
    /** @type {Map<string, {length: number, step: Step}>} */
    const next = new Map();
    for (const [station, soFar] of reached) {
      for (const ride of ridesTo.get(station) ?? []) {
        if (done.has(ride.from)) continue;
        const length = soFar + ride.length;
        const known = next.get(ride.from);
        if (!known || length < known.length - 1e-9) {
          next.set(ride.from, { length, step: { line: ride.line, station } });
        }
      }
    }
    reached = new Map();
    for (const [station, { length, step }] of next) {
      steps.set(station, step);
      done.add(station);
      reached.set(station, length);
    }
  }
  return steps;
}
