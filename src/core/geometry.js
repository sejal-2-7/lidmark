/** @typedef {{x: number, y: number}} Point Kilometres, with y growing to the north. */

/** @param {Point} a @param {Point} b */
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Orders the stops by always going to the nearest one left. Not the shortest
 * round possible, but close to how a person on a bicycle would do it.
 * @template {Point} T
 * @param {Point} start
 * @param {readonly T[]} stops
 * @returns {{order: T[], length: number}} length includes the way back to the start
 */
export function nearestFirst(start, stops) {
  const left = [...stops];
  /** @type {T[]} */
  const order = [];
  let here = start;
  let length = 0;
  while (left.length > 0) {
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < left.length; i++) {
      const d = distance(here, /** @type {T} */ (left[i]));
      if (d < bestDistance) {
        best = i;
        bestDistance = d;
      }
    }
    const next = /** @type {T} */ (left[best]);
    left.splice(best, 1);
    order.push(next);
    length += bestDistance;
    here = next;
  }
  if (order.length > 0) length += distance(here, start);
  return { order, length };
}

/** Angle of a point as seen from the centre. @param {Point} centre @param {Point} p */
export const angleFrom = (centre, p) => Math.atan2(p.y - centre.y, p.x - centre.x);
