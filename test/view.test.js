import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCity } from '../src/city/make.js';
import { runCity } from '../src/run.js';
import { boxOf, overlap, placeLabels } from '../src/view/labels.js';
import { tellDay, tellEnd, tellJourney } from '../src/view/tell.js';

test('a journey is told from door to desk, with the rule that was used', () => {
  const run = runCity(makeCity({ size: 'city' }));
  const told = tellJourney(run, 'T12');
  assert.match(told[0]?.text ?? '', /^Collector C\d+ picks it up at home, near /);
  assert.match(told.at(-1)?.text ?? '', /^It is put down at .+, floor \d+\.$/);
  for (const { step, rule, text } of told) {
    assert.equal(rule !== null, ['sorted', 'shared', 'out'].includes(step.what));
    assert.doesNotMatch(text + rule, /undefined|NaN|:S\d|office:|train:/);
  }
  assert.match(tellEnd(run, 'T12'), /^Right\. It was meant for /);
  assert.match(tellDay(run), /^All 2,400 boxes reached the right desk, the last one at 11:\d\d\.$/);
  assert.throws(() => tellJourney(run, 'T0'), /no box called T0/);
});

test('what goes wrong is told as plainly', () => {
  const run = runCity(makeCity({ size: 'city' }), { use: ['from', 'carrier', 'building', 'floor'] });
  assert.match(tellDay(run), /^[\d,]+ of 2,400 boxes reached the right desk in time\. .*were set aside\.$/);
  for (const [box, verdict] of run.result.verdicts) {
    const told = tellJourney(run, box);
    const last = told.at(-1)?.text ?? '';
    assert.match(last, verdict === 'set aside' ? /^It is set aside at / : /^It is put down at /);
    assert.doesNotMatch(told.map((t) => t.text + t.rule).join(), /undefined|NaN/);
  }
});

test('station names on the map do not cover each other', () => {
  for (let seed = 0; seed < 20; seed++) {
    for (const size of /** @type {const} */ (['town', 'city'])) {
      const { stations } = makeCity({ size, seed, boxes: 10 });
      const span = Math.max(...stations.map((s) => s.y)) - Math.min(...stations.map((s) => s.y));
      const letters = (span / 30) * 0.78;
      const boxes = placeLabels(stations, letters).map((place, i) => boxOf(stations[i]?.name ?? '', place, letters));
      let covered = 0;
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => (covered += overlap(a, b))));
      const all = boxes.reduce((sum, b) => sum + b.width * b.height, 0);
      assert.ok(covered < all * 0.01, `${size} ${seed}: ${((covered / all) * 100).toFixed(1)}% covered`);
    }
  }
});
