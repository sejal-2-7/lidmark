/**
 * Reading a city from a file. The file may have been written by hand, so
 * every problem is reported with the place it was found.
 * @typedef {import('./types.js').City} City
 */

const FORMAT = 'lidmark-city';
const VERSION = 1;

/** @param {City} city */
export function cityToText(city) {
  return JSON.stringify({ format: FORMAT, version: VERSION, ...city }, null, 1) + '\n';
}

/** @param {string} text @returns {City} */
export function cityFromText(text) {
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const top = record(data, 'The file');
  if (top.format !== FORMAT) throw new Error('This is not a Lidmark city file.');
  if (top.version !== VERSION) throw new Error(`This file is version ${String(top.version)}. Only version ${VERSION} can be read.`);

  const stations = list(top.stations, 'stations', (s, where) => ({
    id: word(s.id, `${where}.id`),
    name: word(s.name, `${where}.name`),
    x: number(s.x, `${where}.x`),
    y: number(s.y, `${where}.y`),
  }));
  const stationIds = ids(stations, 'stations');

  const lines = list(top.lines, 'lines', (l, where) => {
    const calls = Array.isArray(l.stations) ? l.stations : [];
    if (calls.length < 2) throw new Error(`${where} needs at least two stations.`);
    const seen = new Set();
    for (const call of calls) {
      known(call, stationIds, where);
      if (seen.has(call)) throw new Error(`${where} calls at ${String(call)} twice.`);
      seen.add(call);
    }
    const colour = word(l.colour, `${where}.colour`);
    if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error(`${where}.colour must look like #1f6fb2.`);
    return { id: word(l.id, `${where}.id`), name: word(l.name, `${where}.name`), colour, stations: calls.map(String) };
  });
  ids(lines, 'lines');

  const homes = list(top.homes, 'homes', (h, where) => ({
    id: word(h.id, `${where}.id`),
    station: known(h.station, stationIds, where),
    x: number(h.x, `${where}.x`),
    y: number(h.y, `${where}.y`),
  }));
  const homeIds = ids(homes, 'homes');

  const buildings = list(top.buildings, 'buildings', (b, where) => ({
    id: word(b.id, `${where}.id`),
    name: word(b.name, `${where}.name`),
    station: known(b.station, stationIds, where),
    x: number(b.x, `${where}.x`),
    y: number(b.y, `${where}.y`),
    floors: floor(b.floors, `${where}.floors`),
  }));
  ids(buildings, 'buildings');
  const floors = new Map(buildings.map((b) => [b.id, b.floors]));

  const customers = list(top.customers, 'customers', (c, where) => {
    const building = word(c.building, `${where}.building`);
    const top = floors.get(building);
    if (top === undefined) throw new Error(`${where} points to ${building}, which is not in the file.`);
    const onFloor = floor(c.floor, `${where}.floor`);
    if (onFloor > top) throw new Error(`${where} is on floor ${onFloor}, but ${building} has ${top}.`);
    return { id: word(c.id, `${where}.id`), home: known(c.home, homeIds, where), building, floor: onFloor };
  });
  ids(customers, 'customers');
  if (customers.length === 0) throw new Error('The city has no customers.');

  return { name: word(top.name, 'name'), stations, lines, homes, buildings, customers };
}

/** @param {unknown} value @param {string} where @returns {Record<string, unknown>} */
function record(value, where) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${where} must be an object.`);
  return /** @type {Record<string, unknown>} */ (value);
}

/**
 * @template T
 * @param {unknown} value @param {string} name
 * @param {(item: Record<string, unknown>, where: string) => T} read
 * @returns {T[]}
 */
function list(value, name, read) {
  if (!Array.isArray(value)) throw new Error(`"${name}" must be a list.`);
  return value.map((item, i) => read(record(item, `${name}[${i}]`), `${name}[${i}]`));
}

/** @param {unknown} value @param {string} where */
function word(value, where) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 80) {
    throw new Error(`${where} must be text of 1 to 80 characters.`);
  }
  return value;
}

/** @param {unknown} value @param {string} where */
function number(value, where) {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1000) {
    throw new Error(`${where} must be a number of kilometres between -1000 and 1000.`);
  }
  return value;
}

/** @param {unknown} value @param {string} where */
function floor(value, where) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 200) {
    throw new Error(`${where} must be a whole number from 1 to 200.`);
  }
  return value;
}

/** @param {unknown} value @param {Set<string>} allowed @param {string} where */
function known(value, allowed, where) {
  if (typeof value !== 'string' || !allowed.has(value)) {
    throw new Error(`${where} points to ${String(value)}, which is not in the file.`);
  }
  return value;
}

/** @param {{id: string}[]} items @param {string} name */
function ids(items, name) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) throw new Error(`"${name}" has two entries called ${item.id}.`);
    seen.add(item.id);
  }
  return /** @type {Set<string>} */ (seen);
}
