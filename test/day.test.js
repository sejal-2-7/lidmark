import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCity } from '../src/city/make.js';
import { Random } from '../src/core/random.js';
import { ALL_MARKS } from '../src/code/marks.js';
import { runCity } from '../src/run.js';
import { runDay } from '../src/sim/day.js';
import { judge } from '../src/sim/judge.js';
import { TIMINGS } from '../src/sim/timings.js';
import { Timetable } from '../src/sim/trains.js';
import { oddCity } from './support/odd-city.js';
import { walk } from './support/walk.js';

/** A day with so much time that only the marks can go wrong. */
const CALM = { carriersLeave: 30 * 60, lastTrain: 29 * 60, lunch: 48 * 60 };

const SUBSETS = Array.from({ length: 32 }, (_, n) => ALL_MARKS.filter((_, i) => n & (1 << i)));

test('on an ordinary morning every box reaches the right desk before lunch', () => {
  for (let seed = 0; seed < 12; seed++) {
    for (const size of /** @type {const} */ (['town', 'city'])) {
      const { result } = runCity(makeCity({ size, seed }));
      assert.deepEqual(result.counts, { right: result.boxes, late: 0, wrong: 0, 'set aside': 0 }, `${size} ${seed}`);
    }
  }
  assert.equal(runCity(makeCity({ size: 'metro', seed: 1 })).result.counts.right, 20000);
});

test('a code without clashes never sends a box to the wrong place, in any odd city', () => {
  let clean = 0;
  for (let seed = 0; seed < 80; seed++) {
    const city = oddCity(seed);
    for (const use of SUBSETS) {
      const run = runCity(city, { use, load: 9, timings: CALM });
      assert.equal(run.day.size, city.customers.length);
      if (run.cards.clashes.length > 0) continue;
      clean++;
      assert.equal(run.result.counts.right, run.result.boxes, `city ${seed}, marks ${use.join()}`);
    }
  }
  assert.ok(clean > 160, `only ${clean} codes were free of clashes`);
});

test('the simulation agrees with following the cards by hand', () => {
  let lost = 0;
  for (let seed = 0; seed < 40; seed++) {
    const city = oddCity(seed);
    for (const use of SUBSETS) {
      const run = runCity(city, { use, load: 9, timings: CALM });
      for (const [box, { end }] of run.day) {
        // A carrier handed too many wrong boxes has a full count, and leaves before the right ones come.
        if ('why' in end && end.why === 'the carrier had already left') continue;
        const got = 'building' in end ? `${end.building}/${end.floor}` : 'lost';
        if (got === 'lost') lost++;
        assert.equal(got, walk(run, box), `city ${seed}, marks ${use.join()}, box ${box}`);
      }
    }
  }
  assert.ok(lost > 100);
});

test('the simulation cannot see an address', () => {
  // Change where everybody works after the lids are painted. The boxes must not notice.
  const run = runCity(makeCity({ size: 'city', seed: 3 }));
  const random = new Random(1);
  const customers = run.city.customers.map((c) => ({ ...c, building: random.pick(run.city.buildings).id, floor: 1 }));
  const moved = { ...run.city, customers };
  const day = runDay(moved, run.plan, run.lids, run.cards);
  assert.deepEqual(day, run.day);
  assert.ok(judge(moved, day).counts.wrong > 2000);

  // Swap two lids, and the two lunches swap desks.
  const [a, b] = ['T1', 'T2'];
  const lids = new Map(run.lids);
  lids.set(a, run.lids.get(b) ?? {}).set(b, run.lids.get(a) ?? {});
  const swapped = runDay(run.city, run.plan, lids, run.cards);
  const desk = (/** @type {typeof day} */ d, /** @type {string} */ box) => {
    const end = d.get(box)?.end;
    return end && 'building' in end ? `${end.building}/${end.floor}` : 'lost';
  };
  assert.equal(desk(swapped, a), desk(run.day, b));
  assert.equal(desk(swapped, b), desk(run.day, a));
});

test('time only moves forward, and every journey ends where its last step says', () => {
  for (let seed = 0; seed < 40; seed++) {
    const run = runCity(oddCity(seed), { use: SUBSETS[seed % 32] ?? ALL_MARKS });
    for (const [, { steps, end }] of run.day) {
      assert.equal(steps[0]?.what, 'picked up');
      let time = 0;
      let place = '';
      for (const step of steps) {
        assert.ok(step.time >= time - 1e-9);
        if (place && ['sorted', 'train', 'shared', 'out'].includes(step.what)) assert.equal(step.place, place);
        time = step.what === 'train' ? step.arrives ?? 0 : step.time;
        if (step.what !== 'picked up') place = step.what === 'train' ? step.to ?? '' : step.place;
      }
      const last = steps.at(-1);
      assert.equal(last?.time, end.time);
      assert.equal(last?.what, 'building' in end ? 'delivered' : 'set aside');
    }
  }
});

test('a lid nobody can read is set aside, and one with too high a floor too', () => {
  const run = runCity(makeCity());
  const lids = new Map(run.lids);
  lids.set('T1', {});
  lids.set('T2', { ...run.lids.get('T2'), floor: '190' });
  lids.set('T3', { ...run.lids.get('T3'), carrier: 'pink whale' });
  lids.set('T4', { ...run.lids.get('T4'), building: '??' });
  const day = runDay(run.city, run.plan, lids, run.cards);
  const why = (/** @type {string} */ box) => {
    const end = day.get(box)?.end;
    return end && 'why' in end ? end.why : 'delivered';
  };
  assert.equal(why('T1'), 'nobody on the platform knows this mark');
  assert.equal(why('T2'), 'the building has no such floor');
  assert.equal(why('T3'), 'no carrier here uses this sign');
  assert.equal(why('T4'), 'the carrier does not know this building');
  // The others are not held up for good by the missing ones.
  assert.equal(judge(run.city, day).counts['set aside'], 4);
});

test('a carrier who is missing a box waits, then leaves without it', () => {
  const run = runCity(makeCity());
  const lids = new Map(run.lids).set('T1', {});
  const carrier = run.plan.carrierOf.get('T1');
  const day = runDay(run.city, run.plan, lids, run.cards);
  for (const [box, { steps }] of day) {
    const out = steps.find((s) => s.what === 'out');
    if (box !== 'T1' && out && out.who === carrier) assert.equal(out.time, TIMINGS.carriersLeave);
  }
});

test('late starts are noticed, and the last train is the last', () => {
  const run = runCity(makeCity({ size: 'city' }));
  const late = runDay(run.city, run.plan, run.lids, run.cards, { startCollecting: TIMINGS.startCollecting + 100, carriersLeave: 15 * 60 });
  const { counts } = judge(run.city, late);
  assert.ok(counts.late > 0);
  assert.equal(counts.wrong, 0);
  const tooLate = runDay(run.city, run.plan, run.lids, run.cards, { startCollecting: 14 * 60 });
  assert.ok([...tooLate.values()].some(({ end }) => 'why' in end && end.why === 'the last train has gone'));
});

test('the timetable gives the first train that can be caught', () => {
  const city = makeCity({ size: 'city' });
  const trains = new Timetable(city, TIMINGS);
  for (const line of city.lines) {
    for (const from of line.stations) for (const to of line.stations) {
      if (from === to) continue;
      for (const ready of [0, 400, 601.5, 700]) {
        const ride = trains.next(line.id, from, to, ready);
        assert.ok(ride && ride.leaves >= ready - 1e-6 && ride.arrives > ride.leaves);
        if (ready > 400) assert.ok(ride.leaves - ready < TIMINGS.trainEvery);
        assert.deepEqual(trains.next(line.id, from, to, ride.leaves), ride);
      }
      assert.equal(trains.next(line.id, from, to, TIMINGS.lastTrain + 1), undefined);
    }
  }
  assert.equal(trains.next('L1', 'S1', 'S1', 600), undefined);
  assert.equal(trains.next('L9', 'S1', 'S2', 600), undefined);
});

test('the right building on the wrong floor is still the wrong desk', () => {
  const run = runCity(makeCity());
  const busy = run.city.customers.find((c) => c.floor > 1);
  assert.ok(busy);
  const lids = new Map(run.lids).set(busy.id, { ...run.lids.get(busy.id), floor: '1' });
  const result = judge(run.city, runDay(run.city, run.plan, lids, run.cards));
  assert.equal(result.verdicts.get(busy.id), 'wrong');
  assert.equal(result.counts.wrong, 1);
});
