/**
 * Who does what. Collectors each pick up one round of homes, and carriers each
 * deliver one round of offices. The plan also writes down, for every box, the
 * right decision at each place where somebody has to look at its lid. Those
 * decisions are what the rule cards are made from and judged against.
 */

import { angleFrom, nearestFirst } from '../core/geometry.js';
import { findRoutes } from '../city/routes.js';

/**
 * @typedef {import('../city/types.js').City} City
 * @typedef {{id: string, station: string, pickups: {box: string, home: string}[]}} Collector
 * @typedef {{id: string, station: string, expected: number}} Carrier
 *   A carrier knows how many boxes to wait for, but not which ones.
 * @typedef {{point: string, to: string, floor: number | null}} Decision
 *   At this point, the box belongs on this pile. A floor is given only at the office.
 * @typedef {object} Plan
 * @property {number} load        the most boxes one person carries
 * @property {Collector[]} collectors
 * @property {Carrier[]} carriers
 * @property {Map<string, string>} carrierOf  box to carrier
 * @property {Map<string, Decision[]>} decisions  box to its right decisions, in order
 */

/** Piles and points are named by short texts, so that they can be printed and compared. */
export const name = {
  /** Sorting by train on a platform. @param {string} station */
  platform: (station) => `platform:${station}`,
  /** Sharing boxes out among the carriers of one station. @param {string} station */
  share: (station) => `share:${station}`,
  /** One carrier's round of offices. @param {string} carrier */
  round: (carrier) => `round:${carrier}`,
  /** @param {string} line @param {string} station */
  train: (line, station) => `train:${line}:${station}`,
  /** @param {string} carrier */
  carrier: (carrier) => `carrier:${carrier}`,
  /** @param {string} building */
  office: (building) => `office:${building}`,
  here: 'here',
};

/** @param {City} city @param {{load?: number}} [options] @returns {Plan} */
export function makePlan(city, { load = 35 } = {}) {
  if (!Number.isInteger(load) || load < 1) throw new Error('A person must carry at least one box.');
  const homes = new Map(city.homes.map((h) => [h.id, h]));
  const buildings = new Map(city.buildings.map((b) => [b.id, b]));

  /** @type {Collector[]} */
  const collectors = [];
  /** @type {Carrier[]} */
  const carriers = [];
  /** @type {Map<string, string>} */
  const carrierOf = new Map();

  const pickups = city.customers.map((c) => ({ box: c.id, place: need(homes, c.home) }));
  const drops = city.customers.map((c) => ({ box: c.id, floor: c.floor, place: need(buildings, c.building) }));
  const pickupsAt = groupBy(pickups, (p) => p.place.station);
  const dropsAt = groupBy(drops, (d) => d.place.station);

  for (const station of city.stations) {
    // Going round the station like the hand of a clock keeps each person's round in one direction.
    const round = (pickupsAt.get(station.id) ?? [])
      .map((p) => ({ ...p, angle: angleFrom(station, p.place) }))
      .sort((a, b) => a.angle - b.angle || compare(a.box, b.box));
    for (const part of chunks(round, load)) {
      const { order } = nearestFirst(station, part.map((p) => ({ x: p.place.x, y: p.place.y, box: p.box, home: p.place.id })));
      collectors.push({
        id: `C${collectors.length + 1}`,
        station: station.id,
        pickups: order.map(({ box, home }) => ({ box, home })),
      });
    }

    // A large office may be split between carriers, but always floor by floor.
    const out = (dropsAt.get(station.id) ?? [])
      .map((d) => ({ ...d, angle: angleFrom(station, d.place) }))
      .sort((a, b) => a.angle - b.angle || compare(a.place.id, b.place.id) || a.floor - b.floor || compare(a.box, b.box));
    for (const part of chunks(out, load)) {
      const id = `W${carriers.length + 1}`;
      carriers.push({ id, station: station.id, expected: part.length });
      for (const d of part) carrierOf.set(d.box, id);
    }
  }

  const routes = findRoutes(city);
  /** @type {Map<string, Decision[]>} */
  const decisions = new Map();
  for (const customer of city.customers) {
    const building = need(buildings, customer.building);
    const carrier = need(carrierOf, customer.id);
    const goal = building.station;
    /** @type {Decision[]} */
    const list = [];
    let here = need(homes, customer.home).station;
    while (here !== goal) {
      const step = routes.get(goal)?.get(here);
      if (!step) throw new Error(`No train goes from ${here} to ${goal}, so ${customer.id} cannot be delivered.`);
      list.push({ point: name.platform(here), to: name.train(step.line, step.station), floor: null });
      here = step.station;
    }
    list.push({ point: name.platform(goal), to: name.here, floor: null });
    list.push({ point: name.share(goal), to: name.carrier(carrier), floor: null });
    list.push({ point: name.round(carrier), to: name.office(building.id), floor: customer.floor });
    decisions.set(customer.id, list);
  }
  return { load, collectors, carriers, carrierOf, decisions };
}

/**
 * Splits a list into as few parts as possible, all nearly the same size.
 * @template T @param {T[]} items @param {number} most @returns {T[][]}
 */
export function chunks(items, most) {
  const count = Math.ceil(items.length / most);
  return Array.from({ length: count }, (_, i) =>
    items.slice(Math.floor((i * items.length) / count), Math.floor(((i + 1) * items.length) / count)),
  );
}

/** @template T @param {T[]} items @param {(item: T) => string} key */
function groupBy(items, key) {
  /** @type {Map<string, T[]>} */
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/** @template T @param {Map<string, T>} map @param {string} key @returns {T} */
function need(map, key) {
  const value = map.get(key);
  if (value === undefined) throw new Error(`Nothing is called ${key}.`);
  return value;
}

/** @param {string} a @param {string} b */
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
