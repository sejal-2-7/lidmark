/**
 * Rule cards: what each person has to know by heart. A card says "when the lid
 * shows this, put the box there". Cards are worked out from the right
 * decisions and the painted lids, and nothing else.
 *
 * This is also where a code proves itself. If two boxes look the same to
 * somebody who has to treat them differently, no amount of care will help:
 * the code is ambiguous there, and the clash is reported.
 */

import { MARKS, READS } from './marks.js';

/**
 * @typedef {import('./marks.js').MarkId} MarkId
 * @typedef {import('./marks.js').Lid} Lid
 * @typedef {import('../plan/plan.js').Plan} Plan
 * @typedef {{reading: string[], to: string, floor: number | 'as marked' | null, boxes: number}} Row
 * @typedef {object} Card
 * @property {string} point
 * @property {readonly MarkId[]} reads   the marks this person looks at
 * @property {Row[]} rows                each row is one thing to remember
 * @property {number} piles              how many different piles there are
 * @property {Map<string, Row>} byReading
 * @typedef {{point: string, reading: string[], options: {to: string, floor: number | null, boxes: number}[]}} Clash
 * @typedef {{cards: Map<string, Card>, clashes: Clash[]}} Cards
 */

const LITERAL = new Set(MARKS.filter((m) => m.literal).map((m) => m.id));
const GAP = '\u0001';

/** The kind of place a point is, such as "platform". @param {string} point */
export const kindOf = (point) => point.slice(0, point.indexOf(':'));

/**
 * @param {Plan} plan @param {Map<string, Lid>} lids
 * @param {readonly MarkId[]} use  the marks that were painted
 * @returns {Cards}
 */
export function makeCards(plan, lids, use) {
  /** Point, then reading, then pile, then how many boxes. @type {Map<string, Map<string, Map<string, number>>>} */
  const seen = new Map();
  for (const [box, decisions] of plan.decisions) {
    const lid = lids.get(box) ?? {};
    for (const { point, to, floor } of decisions) {
      const reading = readsAt(point, use).map((m) => lid[m] ?? '').join(GAP);
      const pile = floor === null ? to : `${to}${GAP}${floor}`;
      const readings = getOrAdd(seen, point, () => new Map());
      const piles = getOrAdd(readings, reading, () => new Map());
      piles.set(pile, (piles.get(pile) ?? 0) + 1);
    }
  }

  /** @type {Map<string, Card>} */
  const cards = new Map();
  /** @type {Clash[]} */
  const clashes = [];
  for (const [point, readings] of seen) {
    const reads = readsAt(point, use);
    /** @type {Row[]} */
    const exact = [];
    const distinct = new Set();
    for (const [key, piles] of readings) {
      const reading = key.split(GAP);
      const options = [...piles].map(([pile, boxes]) => ({ ...splitPile(pile), boxes }));
      for (const o of options) distinct.add(o.to);
      options.sort((a, b) => b.boxes - a.boxes || compare(a.to, b.to) || (a.floor ?? 0) - (b.floor ?? 0));
      const usual = options[0];
      if (!usual) continue;
      if (options.length > 1) clashes.push({ point, reading: reads.length ? reading : [], options });
      // Faced with a clash, a person does what is right most often.
      let total = 0;
      for (const o of options) total += o.boxes;
      exact.push({ reading: reads.length ? reading : [], to: usual.to, floor: usual.floor, boxes: total });
    }
    const rows = mergeLiteral(exact, reads);
    rows.sort((a, b) => compareReadings(a.reading, b.reading));
    cards.set(point, {
      point,
      reads,
      rows,
      piles: distinct.size,
      byReading: new Map(rows.map((r) => [r.reading.join(GAP), r])),
    });
  }
  clashes.sort((a, b) => compare(a.point, b.point) || compareReadings(a.reading, b.reading));
  return { cards, clashes };
}

/**
 * What a person does with this lid.
 * @param {Card} card @param {Lid} lid
 * @returns {{row: Row, to: string, floor: number | null} | undefined} nothing, when no rule fits
 */
export function readLid(card, lid) {
  const reading = card.reads.map((m) => lid[m] ?? '');
  const exact = card.byReading.get(reading.join(GAP));
  if (exact && exact.floor !== 'as marked') return { row: exact, to: exact.to, floor: exact.floor };
  const at = card.reads.findIndex((m) => LITERAL.has(m));
  if (at < 0) return undefined;
  const floor = Number(reading[at]);
  reading[at] = '*';
  const any = card.byReading.get(reading.join(GAP));
  if (!any || !Number.isInteger(floor) || floor < 1) return undefined;
  return { row: any, to: any.to, floor };
}

/** @param {string} point @param {readonly MarkId[]} use */
const readsAt = (point, use) => (READS[kindOf(point)] ?? []).filter((m) => use.includes(m));

/**
 * "BH, floor 3" and "BH, floor 9" are one thing to remember, not two, as long
 * as the floor painted on the lid is the floor to go to.
 * @param {Row[]} rows @param {readonly MarkId[]} reads @returns {Row[]}
 */
function mergeLiteral(rows, reads) {
  const at = reads.findIndex((m) => LITERAL.has(m));
  if (at < 0) return rows;
  /** @type {Map<string, Row[]>} */
  const groups = new Map();
  for (const row of rows) {
    const rest = row.reading.filter((_, i) => i !== at).join(GAP);
    getOrAdd(groups, rest, () => []).push(row);
  }
  return [...groups.values()].flatMap((group) => {
    const first = /** @type {Row} */ (group[0]);
    const same = group.every((r) => r.to === first.to && String(r.floor) === r.reading[at]);
    if (!same) return group;
    const reading = first.reading.map((r, i) => (i === at ? '*' : r));
    let boxes = 0;
    for (const r of group) boxes += r.boxes;
    return [{ reading, to: first.to, floor: /** @type {const} */ ('as marked'), boxes }];
  });
}

/** @param {string} pile */
function splitPile(pile) {
  const at = pile.indexOf(GAP);
  return at < 0 ? { to: pile, floor: null } : { to: pile.slice(0, at), floor: Number(pile.slice(at + 1)) };
}

/** @template K, V @param {Map<K, V>} map @param {K} key @param {() => V} make @returns {V} */
function getOrAdd(map, key, make) {
  let value = map.get(key);
  if (value === undefined) {
    value = make();
    map.set(key, value);
  }
  return value;
}

/** @param {string[]} a @param {string[]} b */
function compareReadings(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const order = (a[i] ?? '').localeCompare(b[i] ?? '', 'en', { numeric: true });
    if (order !== 0) return order;
  }
  return 0;
}

/** @param {string} a @param {string} b */
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
