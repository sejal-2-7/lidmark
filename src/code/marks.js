/**
 * The marks on a lid. This is a hand-made code in the style of the one
 * Mumbai's dabbawalas are known for: a mark for the home station, a number for
 * the office station, a sign for the carrier, letters for the building and the
 * floor number.
 * @typedef {import('../city/types.js').City} City
 * @typedef {import('../plan/plan.js').Plan} Plan
 */

/**
 * @typedef {'from' | 'to' | 'carrier' | 'building' | 'floor'} MarkId
 * @typedef {{id: MarkId, label: string, meaning: string, literal: boolean}} Mark
 *   A literal mark says what it means, so nobody has to learn it: 7 is floor 7.
 * @typedef {Partial<Record<MarkId, string>>} Lid
 */

/** @type {readonly Mark[]} */
export const MARKS = [
  { id: 'from', label: 'Home station', meaning: 'where the empty box goes back to', literal: false },
  { id: 'to', label: 'Office station', meaning: 'where to get off the train', literal: false },
  { id: 'carrier', label: 'Carrier', meaning: 'who takes it from there', literal: false },
  { id: 'building', label: 'Building', meaning: 'which door', literal: false },
  { id: 'floor', label: 'Floor', meaning: 'how far up', literal: true },
];

export const ALL_MARKS = /** @type {readonly MarkId[]} */ (MARKS.map((m) => m.id));

/** What people look at, by the kind of place they are standing in. @type {Record<string, readonly MarkId[]>} */
export const READS = {
  platform: ['to'],
  share: ['carrier'],
  round: ['building', 'floor'],
};

export const SHAPES = ['cross', 'circle', 'triangle', 'square', 'star', 'arrow', 'bars', 'moon'];
export const PAINTS = ['red', 'blue', 'green', 'yellow', 'white', 'black'];

/**
 * Paints every lid.
 * @param {City} city @param {Plan} plan
 * @param {readonly MarkId[]} [use]  marks that are left off are not painted at all
 * @returns {Map<string, Lid>}
 */
export function paintLids(city, plan, use = ALL_MARKS) {
  const stationLetters = shortNames(city.stations.map((s) => [s.id, s.name]));
  const stationNumber = new Map(city.stations.map((s, i) => [s.id, String(i + 1)]));
  const homes = new Map(city.homes.map((h) => [h.id, h]));
  const buildings = new Map(city.buildings.map((b) => [b.id, b]));

  /** @type {Map<string, string>} */
  const signs = new Map();
  /** @type {Map<string, number>} */
  const carriersAt = new Map();
  for (const carrier of plan.carriers) {
    const n = carriersAt.get(carrier.station) ?? 0;
    carriersAt.set(carrier.station, n + 1);
    signs.set(carrier.id, sign(n));
  }

  // Building letters only have to differ within a station.
  /** @type {Map<string, string>} */
  const buildingLetters = new Map();
  for (const station of city.stations) {
    const there = city.buildings.filter((b) => b.station === station.id);
    for (const [id, letters] of initials(there.map((b) => [b.id, b.name]))) buildingLetters.set(id, letters);
  }

  /** @type {Map<string, Lid>} */
  const lids = new Map();
  for (const c of city.customers) {
    const home = homes.get(c.home);
    const building = buildings.get(c.building);
    if (!home || !building) throw new Error(`${c.id} has no home or no office.`);
    /** @type {Required<Lid>} */
    const full = {
      from: stationLetters.get(home.station) ?? '',
      to: stationNumber.get(building.station) ?? '',
      carrier: signs.get(plan.carrierOf.get(c.id) ?? '') ?? '',
      building: buildingLetters.get(building.id) ?? '',
      floor: String(c.floor),
    };
    /** @type {Lid} */
    const lid = {};
    for (const mark of use) lid[mark] = full[mark];
    lids.set(c.id, lid);
  }
  return lids;
}

/** The sign of the nth carrier at a station, such as "red cross". @param {number} n */
export function sign(n) {
  const shape = n % SHAPES.length;
  const row = Math.floor(n / SHAPES.length);
  const paint = (shape + row) % PAINTS.length;
  const round = Math.floor(row / PAINTS.length);
  return `${PAINTS[paint]} ${SHAPES[shape]}${round === 0 ? '' : ` ${round + 1}`}`;
}

/** Two letters for each station name, all different. @param {[string, string][]} names */
export function shortNames(names) {
  /** @type {Map<string, string>} */
  const result = new Map();
  const taken = new Set();
  for (const [id, full] of names) {
    const letters = full.toUpperCase().replace(/[^A-Z]/g, '') || 'X';
    const first = letters.slice(0, 1);
    const options = [...letters.slice(1)].map((l) => first + l);
    const free = options.find((o) => !taken.has(o)) ?? numbered(first, taken);
    taken.add(free);
    result.set(id, free);
  }
  return result;
}

/** Initials such as BH for Banyan House, with a number when they are taken. @param {[string, string][]} names */
function initials(names) {
  /** @type {Map<string, string>} */
  const result = new Map();
  const taken = new Set();
  for (const [id, full] of names) {
    const letters = full.split(/\s+/).map((w) => w.slice(0, 1).toUpperCase()).filter((l) => /[A-Z]/.test(l)).join('') || 'X';
    const free = taken.has(letters) ? numbered(letters, taken) : letters;
    taken.add(free);
    result.set(id, free);
  }
  return result;
}

/** @param {string} start @param {Set<string>} taken */
function numbered(start, taken) {
  let n = 2;
  while (taken.has(`${start}${n}`)) n++;
  return `${start}${n}`;
}
