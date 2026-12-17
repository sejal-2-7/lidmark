import { Random } from '../../src/core/random.js';

/** @typedef {import('../../src/city/types.js').City} City */

/**
 * A small random city that does not come from the city maker: odd railways,
 * crowded offices, homes next to the office. Every station can be reached.
 * @param {number} seed @returns {City}
 */
export function oddCity(seed) {
  const random = new Random(seed + 5000);
  const count = random.whole(1, 9);
  const stations = Array.from({ length: count }, (_, i) => ({ id: `S${i + 1}`, name: `Stop ${'ABCDEFGHI'[i]}`, x: random.between(0, 12), y: random.between(0, 25) }));
  const ids = stations.map((s) => s.id);
  /** @type {City['lines']} */
  const lines = [];
  // Each new line starts from a station that is already joined up.
  const joined = [/** @type {string} */ (ids[0])];
  let left = ids.slice(1);
  while (left.length > 0) {
    const take = random.whole(1, left.length);
    const middle = random.whole(0, take);
    const fresh = left.slice(0, take);
    left = left.slice(take);
    lines.push({ id: `L${lines.length + 1}`, name: `Line ${lines.length + 1}`, colour: '#336699', stations: [...fresh.slice(0, middle), random.pick(joined), ...fresh.slice(middle)] });
    joined.push(...fresh);
  }
  if (count > 2 && random.next() < 0.5) {
    lines.push({ id: `L${lines.length + 1}`, name: 'Extra', colour: '#336699', stations: random.shuffle([...ids]).slice(0, random.whole(2, count)) });
  }
  const buildings = Array.from({ length: random.whole(1, 8) }, (_, i) => ({
    id: `B${i + 1}`, name: random.pick(['Banyan House', 'Blue Heron', 'Kite Mills', 'Teak Court']), station: random.pick(ids),
    x: random.between(0, 12), y: random.between(0, 25), floors: random.whole(1, 12),
  }));
  const boxes = random.whole(1, 90);
  const homes = Array.from({ length: boxes }, (_, i) => ({ id: `H${i + 1}`, station: random.pick(ids), x: random.between(0, 12), y: random.between(0, 25) }));
  const customers = homes.map((h, i) => {
    const building = random.pick(buildings);
    return { id: `T${i + 1}`, home: h.id, building: building.id, floor: random.whole(1, building.floors) };
  });
  return { name: 'Odd', stations, lines, homes, buildings, customers };
}
