import assert from 'node:assert/strict';
import test from 'node:test';
import { cityFromText, cityToText } from '../src/city/file.js';
import { makeCity, SIZES } from '../src/city/make.js';
import { findRoutes } from '../src/city/routes.js';
import { distance } from '../src/core/geometry.js';
import { oddCity } from './support/odd-city.js';

test('the same number always makes the same city', () => {
  assert.deepEqual(makeCity({ seed: 7 }), makeCity({ seed: 7 }));
  assert.notDeepEqual(makeCity({ seed: 7 }), makeCity({ seed: 8 }));
});

test('every made-up city is valid, at every size', () => {
  for (const size of /** @type {(keyof typeof SIZES)[]} */ (['town', 'city', 'metro'])) {
    for (let seed = 0; seed < (size === 'metro' ? 2 : 15); seed++) {
      const city = makeCity({ size, seed });
      assert.equal(city.customers.length, SIZES[size].boxes);
      assert.equal(new Set(city.stations.map((s) => s.name)).size, city.stations.length);
      assert.deepEqual(cityFromText(cityToText(city)), city);
    }
  }
});

test('a city needs a sensible number of boxes', () => {
  for (const boxes of [0, -1, 2.5, NaN, 1_000_001]) assert.throws(() => makeCity({ boxes }), /whole number from 1/);
});

test('a broken city file says where it is broken', () => {
  const good = () => JSON.parse(cityToText(makeCity()));
  /** @type {[(c: any) => void, RegExp][]} */
  const breaks = [
    [(c) => (c.format = 'x'), /not a Lidmark city file/],
    [(c) => (c.version = 2), /version 2/],
    [(c) => (c.stations[1].x = 'far'), /stations\[1\]\.x/],
    [(c) => (c.stations[1].id = c.stations[0].id), /two entries called S1/],
    [(c) => (c.lines[0].stations = ['S1']), /at least two stations/],
    [(c) => (c.lines[0].stations = ['S1', 'S2', 'S1']), /calls at S1 twice/],
    [(c) => (c.lines[0].colour = 'url(x)'), /colour must look like/],
    [(c) => (c.homes[3].station = 'S99'), /homes\[3\] points to S99/],
    [(c) => (c.buildings[0].floors = 0), /floors must be a whole number/],
    [(c) => (c.customers[2].building = 'B9999'), /customers\[2\] points to B9999/],
    [(c) => (c.customers[2].floor = 150), /floor 150, but/],
    [(c) => (c.customers = []), /no customers/],
    [(c) => (c.homes = {}), /"homes" must be a list/],
  ];
  for (const [change, message] of breaks) {
    const city = good();
    change(city);
    assert.throws(() => cityFromText(JSON.stringify(city)), message);
  }
  assert.throws(() => cityFromText('{'), /not valid JSON/);
  assert.throws(() => cityFromText('[]'), /must be an object/);
});

test('routes use the fewest trains, then the shortest way, checked by trying everything', () => {
  for (let seed = 0; seed < 60; seed++) {
    const city = oddCity(seed);
    const at = new Map(city.stations.map((s) => [s.id, s]));
    /** @param {string[]} calls @param {number} a @param {number} b */
    const along = (calls, a, b) => {
      let total = 0;
      for (let i = Math.min(a, b); i < Math.max(a, b); i++) {
        total += distance(/** @type {any} */ (at.get(calls[i] ?? '')), /** @type {any} */ (at.get(calls[i + 1] ?? '')));
      }
      return total;
    };
    // Best [trains, length] between all pairs, by improving until nothing changes.
    /** @type {Map<string, [number, number]>} */
    const best = new Map();
    for (const l of city.lines) {
      l.stations.forEach((a, i) => l.stations.forEach((b, j) => {
        if (i === j) return;
        const length = along(l.stations, i, j);
        if (length < (best.get(`${a} ${b}`)?.[1] ?? Infinity)) best.set(`${a} ${b}`, [1, length]);
      }));
    }
    for (let changed = true; changed; ) {
      changed = false;
      for (const a of at.keys()) for (const b of at.keys()) for (const c of at.keys()) {
        const x = best.get(`${a} ${b}`);
        const y = best.get(`${b} ${c}`);
        if (!x || !y || a === c) continue;
        const now = best.get(`${a} ${c}`) ?? [Infinity, Infinity];
        const trains = x[0] + y[0];
        const length = x[1] + y[1];
        if (trains < now[0] || (trains === now[0] && length < now[1] - 1e-9)) {
          best.set(`${a} ${c}`, [trains, length]);
          changed = true;
        }
      }
    }
    const routes = findRoutes(city);
    for (const from of at.keys()) for (const to of at.keys()) {
      if (from === to) continue;
      let here = from;
      let trains = 0;
      let length = 0;
      while (here !== to) {
        const step = routes.get(to)?.get(here);
        assert.ok(step, `${from} to ${to} in city ${seed}`);
        const calls = city.lines.find((l) => l.id === step.line)?.stations ?? [];
        length += along(calls, calls.indexOf(here), calls.indexOf(step.station));
        here = step.station;
        trains++;
      }
      const [fewest, shortest] = best.get(`${from} ${to}`) ?? [0, 0];
      assert.equal(trains, fewest);
      assert.ok(Math.abs(length - shortest) < 1e-6);
    }
  }
});
