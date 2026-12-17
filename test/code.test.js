import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCity } from '../src/city/make.js';
import { makeCards, readLid } from '../src/code/cards.js';
import { ALL_MARKS, paintLids, READS, shortNames, sign } from '../src/code/marks.js';
import { marksRead, measureMemory } from '../src/code/measure.js';
import { chunks, makePlan } from '../src/plan/plan.js';
import { oddCity } from './support/odd-city.js';

/** Every way of leaving marks off. */
const SUBSETS = Array.from({ length: 32 }, (_, n) => ALL_MARKS.filter((_, i) => n & (1 << i)));

test('nobody carries more than they can, and every box has one carrier', () => {
  for (let seed = 0; seed < 40; seed++) {
    const city = oddCity(seed);
    const load = 1 + (seed % 12);
    const plan = makePlan(city, { load });
    assert.ok(plan.collectors.every((c) => c.pickups.length >= 1 && c.pickups.length <= load));
    assert.deepEqual(plan.collectors.flatMap((c) => c.pickups.map((p) => p.box)).sort(), city.customers.map((c) => c.id).sort());
    /** @type {Map<string, number>} */
    const held = new Map();
    for (const carrier of plan.carrierOf.values()) held.set(carrier, (held.get(carrier) ?? 0) + 1);
    assert.ok([...held.values()].every((n) => n <= load));
    assert.deepEqual(plan.carriers.map((c) => [c.id, c.expected]).sort(), [...held].sort());
    assert.equal(plan.carrierOf.size, city.customers.length);
  }
});

test('lists are split into the fewest nearly equal parts', () => {
  assert.deepEqual(chunks([1, 2, 3, 4, 5, 6, 7], 3).map((c) => c.length), [2, 2, 3]);
  assert.deepEqual(chunks([], 3), []);
});

test('a city cut in two is refused', () => {
  const city = makeCity();
  city.lines = [];
  assert.throws(() => makePlan(city), /No train goes from/);
});

test('carrier signs never repeat at one station', () => {
  assert.equal(new Set(Array.from({ length: 500 }, (_, i) => sign(i))).size, 500);
  assert.equal(sign(0), 'red cross');
  // The first few differ in both shape and colour, so they are hard to mix up.
  const first = Array.from({ length: 6 }, (_, i) => sign(i).split(' '));
  assert.equal(new Set(first.map((s) => s[0])).size, 6);
  assert.equal(new Set(first.map((s) => s[1])).size, 6);
});

test('stations with alike names still get different letters', () => {
  const names = Array.from({ length: 40 }, (_, i) => /** @type {[string, string]} */ ([`S${i}`, 'Aba']));
  assert.equal(new Set(shortNames(names).values()).size, 40);
});

test('a clash is reported exactly when two boxes look alike but belong apart', () => {
  for (let seed = 0; seed < 25; seed++) {
    const city = oddCity(seed);
    const plan = makePlan(city, { load: 12 });
    for (const use of SUBSETS) {
      const lids = paintLids(city, plan, use);
      const { clashes } = makeCards(plan, lids, use);
      // The slow and obvious way: compare every pair of boxes at every point.
      /** @type {Map<string, {seen: string, pile: string}[]>} */
      const at = new Map();
      for (const [box, decisions] of plan.decisions) {
        for (const d of decisions) {
          const marks = READS[d.point.split(':')[0] ?? ''] ?? [];
          const seen = marks.map((m) => lids.get(box)?.[m] ?? '').join('/');
          at.set(d.point, [...(at.get(d.point) ?? []), { seen, pile: `${d.to}/${d.floor}` }]);
        }
      }
      const expected = new Set();
      for (const [point, boxes] of at) {
        for (const a of boxes) for (const b of boxes) if (a.seen === b.seen && a.pile !== b.pile) expected.add(`${point} ${a.seen}`);
      }
      assert.equal(clashes.length, expected.size, `city ${seed}, marks ${use.join()}`);
    }
  }
});

test('without clashes, every card gives the right answer for every box', () => {
  for (let seed = 0; seed < 25; seed++) {
    const city = oddCity(seed);
    const plan = makePlan(city, { load: 12 });
    for (const use of SUBSETS) {
      const lids = paintLids(city, plan, use);
      const { cards, clashes } = makeCards(plan, lids, use);
      const clashing = new Set(clashes.map((c) => c.point));
      for (const [box, decisions] of plan.decisions) {
        for (const d of decisions) {
          if (clashing.has(d.point)) continue;
          const card = cards.get(d.point);
          const found = card && readLid(card, lids.get(box) ?? {});
          assert.deepEqual({ to: found?.to, floor: found?.floor }, { to: d.to, floor: d.floor });
        }
      }
    }
  }
});

test('a floor number does not have to be learned, unless it means something else', () => {
  const plan = {
    load: 35, collectors: [], carriers: [], carrierOf: new Map(),
    decisions: new Map([
      ['T1', [{ point: 'round:W1', to: 'office:B1', floor: 3 }]],
      ['T2', [{ point: 'round:W1', to: 'office:B1', floor: 9 }]],
    ]),
  };
  const lids = new Map([['T1', { building: 'BH', floor: '3' }], ['T2', { building: 'BH', floor: '9' }]]);
  const card = makeCards(plan, lids, ['building', 'floor']).cards.get('round:W1');
  assert.ok(card);
  assert.deepEqual(card.rows, [{ reading: ['BH', '*'], to: 'office:B1', floor: 'as marked', boxes: 2 }]);
  assert.equal(readLid(card, { building: 'BH', floor: '5' })?.floor, 5);
  assert.equal(readLid(card, { building: 'XX', floor: '5' }), undefined);
  assert.equal(readLid(card, { building: 'BH' }), undefined);

  // Somebody painted 8 for floor 9. Now both lids have to be learned.
  lids.set('T2', { building: 'BH', floor: '8' });
  const odd = makeCards(plan, lids, ['building', 'floor']).cards.get('round:W1');
  assert.deepEqual(odd?.rows.map((r) => [r.reading.join(), r.floor]), [['BH,3', 3], ['BH,8', 9]]);
});

test('no card has fewer rows than piles unless it is guessing', () => {
  for (let seed = 0; seed < 40; seed++) {
    const city = oddCity(seed);
    const plan = makePlan(city);
    const { cards } = makeCards(plan, paintLids(city, plan), ALL_MARKS);
    for (const card of cards.values()) assert.ok(card.rows.length >= card.piles);
  }
});

test('memory is measured on the longest card of each kind', () => {
  const city = makeCity({ size: 'city' });
  const plan = makePlan(city);
  const cards = makeCards(plan, paintLids(city, plan), ALL_MARKS);
  const loads = measureMemory(cards);
  assert.deepEqual(loads.map((l) => l.kind), ['platform', 'share', 'round']);
  for (const load of loads) {
    const own = [...cards.cards.values()].filter((c) => c.point.startsWith(load.kind));
    assert.equal(load.points, own.length);
    assert.equal(load.most, Math.max(...own.map((c) => c.rows.length)));
  }
  assert.deepEqual([...marksRead(cards)].sort(), ['building', 'carrier', 'floor', 'to']);
});

test('an office is split between carriers by floor, never in the middle of the pile', () => {
  const city = makeCity({ seed: 2 });
  const tower = city.buildings[0];
  assert.ok(tower);
  tower.floors = 20;
  city.customers.forEach((c, i) => Object.assign(c, { building: tower.id, floor: 1 + ((i * 7) % 20) }));
  const plan = makePlan(city, { load: 30 });
  const ranges = plan.carriers.map(({ id }) => {
    const floors = city.customers.filter((c) => plan.carrierOf.get(c.id) === id).map((c) => c.floor);
    return [Math.min(...floors), Math.max(...floors)];
  }).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
  assert.ok(ranges.length > 1);
  for (let i = 1; i < ranges.length; i++) assert.ok((ranges[i]?.[0] ?? 0) >= (ranges[i - 1]?.[1] ?? 0));
});

test('somebody who has to guess does what is right most often', () => {
  const city = makeCity({ size: 'city' });
  const use = /** @type {const} */ (['carrier', 'building', 'floor']);
  const plan = makePlan(city);
  const { cards, clashes } = makeCards(plan, paintLids(city, plan, use), use);
  assert.ok(clashes.length > 5);
  for (const { point, reading, options } of clashes) {
    const most = Math.max(...options.map((o) => o.boxes));
    const row = cards.get(point)?.byReading.get(reading.join('\u0001'));
    assert.equal(options.find((o) => o.to === row?.to && o.floor === row?.floor)?.boxes, most);
  }
});
