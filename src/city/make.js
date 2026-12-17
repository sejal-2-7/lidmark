import { Random } from '../core/random.js';
import { buildingNames, CITY_NAMES, stationNames } from './names.js';

/**
 * @typedef {import('./types.js').City} City
 * @typedef {import('./types.js').Station} Station
 * @typedef {import('./types.js').Line} Line
 */

/**
 * @typedef {'town' | 'city' | 'metro'} Size
 * @type {Record<Size, {boxes: number, main: number, east: number, harbour: number, link: boolean}>}
 */
export const SIZES = {
  town: { boxes: 240, main: 6, east: 4, harbour: 0, link: false },
  city: { boxes: 2400, main: 12, east: 9, harbour: 6, link: false },
  metro: { boxes: 20000, main: 18, east: 14, harbour: 9, link: true },
};

const COLOURS = { main: '#1f6fb2', east: '#c8452d', harbour: '#2f8f5b', link: '#8a5ab5' };

/**
 * Makes up a long, thin city: offices crowd the south, homes fill the north,
 * and railway lines join the two. The same size and seed always give the
 * same city.
 * @param {{size?: Size, seed?: number, boxes?: number}} [options]
 * @returns {City}
 */
export function makeCity({ size = 'town', seed = 1, boxes } = {}) {
  const shape = SIZES[size];
  if (!shape) throw new Error(`There is no city size called "${size}". Use town, city or metro.`);
  const boxCount = boxes ?? shape.boxes;
  if (!Number.isInteger(boxCount) || boxCount < 1 || boxCount > 1_000_000) {
    throw new Error('The number of boxes must be a whole number from 1 to 1,000,000.');
  }
  const random = new Random(seed * 7919 + shape.main);
  const { stations, lines } = railways(random, shape);
  const north = Math.max(...stations.map((s) => s.y));

  // 0 at the southern tip, 1 in the far north.
  const northness = stations.map((s) => s.y / north);
  const homeWeight = northness.map((n) => Math.max(0, n - 0.22) ** 1.2 * random.between(0.6, 1.4));
  const officeWeight = northness.map((n) => Math.max(0, 0.62 - n) ** 1.6 * random.between(0.5, 1.5));

  const buildingCount = Math.max(3, Math.round(boxCount / 7));
  const names = buildingNames(random, buildingCount);
  const buildings = names.map((name, i) => {
    const station = /** @type {Station} */ (stations[random.weighted(officeWeight)]);
    return {
      id: id('B', i),
      name,
      station: station.id,
      x: round(station.x + random.bell() * 0.32),
      y: round(station.y + random.bell() * 0.32),
      floors: random.whole(2, 22),
    };
  });
  // A few offices order far more lunches than the rest.
  const popularity = buildings.map(() => 0.3 + random.next() ** 4 * 8);

  const homes = [];
  const customers = [];
  for (let i = 0; i < boxCount; i++) {
    const station = /** @type {Station} */ (stations[random.weighted(homeWeight)]);
    const building = /** @type {typeof buildings[number]} */ (buildings[random.weighted(popularity)]);
    homes.push({
      id: id('H', i),
      station: station.id,
      x: round(station.x + random.bell() * 0.55),
      y: round(station.y + random.bell() * 0.55),
    });
    customers.push({ id: id('T', i), home: id('H', i), building: building.id, floor: random.whole(1, building.floors) });
  }

  return { name: CITY_NAMES[seed % CITY_NAMES.length] ?? 'Sagarpur', stations, lines, homes, buildings, customers };
}

/**
 * @param {Random} random
 * @param {typeof SIZES[Size]} shape
 * @returns {{stations: Station[], lines: Line[]}}
 */
function railways(random, shape) {
  /** @type {Station[]} */
  const stations = [];
  const total = shape.main + shape.east - 1 + Math.max(0, shape.harbour - 1) + (shape.link ? 3 : 0);
  const names = stationNames(random, total);

  /** @param {number} x @param {number} y */
  const add = (x, y) => {
    const i = stations.length;
    const station = { id: id('S', i), name: names[i] ?? `Station ${i + 1}`, x: round(x), y: round(y) };
    stations.push(station);
    return station;
  };

  // The main line runs from the southern tip straight up the coast.
  let x = 4;
  let y = 0.6;
  const main = [];
  for (let i = 0; i < shape.main; i++) {
    main.push(add(x, y));
    x += random.between(-0.25, 0.3);
    y += random.between(1.4, 2.1);
  }

  // The east line crosses it at one station and leans away inland.
  const hub = /** @type {Station} */ (main[Math.max(1, Math.round(shape.main * 0.25))]);
  const east = [];
  const below = Math.max(1, Math.round(shape.east * 0.2));
  for (let i = below; i > 0; i--) {
    east.push(add(hub.x + 1.1 * i + random.between(-0.1, 0.2), hub.y - 1.3 * i + random.between(-0.2, 0.2)));
  }
  east.push(hub);
  x = hub.x;
  y = hub.y;
  for (let i = below + 1; i < shape.east; i++) {
    x += random.between(0.7, 1.15);
    y += random.between(1.3, 1.9);
    east.push(add(x, y));
  }

  /** @type {Line[]} */
  const lines = [
    { id: 'L1', name: 'Coast line', colour: COLOURS.main, stations: main.map((s) => s.id) },
    { id: 'L2', name: 'Hill line', colour: COLOURS.east, stations: east.map((s) => s.id) },
  ];

  if (shape.harbour > 0) {
    const start = /** @type {Station} */ (east[below + 2]);
    const harbour = [start];
    x = start.x;
    y = start.y;
    for (let i = 1; i < shape.harbour; i++) {
      x += random.between(1.2, 1.8);
      y += random.between(0.1, 0.8);
      harbour.push(add(x, y));
    }
    lines.push({ id: 'L3', name: 'Creek line', colour: COLOURS.harbour, stations: harbour.map((s) => s.id) });
  }

  if (shape.link) {
    const from = /** @type {Station} */ (main[Math.round(shape.main * 0.7)]);
    const to = /** @type {Station} */ (east[Math.round(shape.east * 0.75)]);
    const link = [from];
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      link.push(add(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + random.between(-0.3, 0.3)));
    }
    link.push(to);
    lines.push({ id: 'L4', name: 'Cross line', colour: COLOURS.link, stations: link.map((s) => s.id) });
  }
  return { stations, lines };
}

/** @param {string} letter @param {number} i */
const id = (letter, i) => `${letter}${i + 1}`;

/** Metres are fine enough. @param {number} n */
const round = (n) => Math.round(n * 1000) / 1000;
