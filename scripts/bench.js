/** How long each part of a morning takes, and how much memory it leaves behind. */

import { cpus } from 'node:os';
import { makeCity } from '../src/city/make.js';
import { makeCards } from '../src/code/cards.js';
import { ALL_MARKS, paintLids } from '../src/code/marks.js';
import { measureMemory } from '../src/code/measure.js';
import { makePlan } from '../src/plan/plan.js';
import { runDay } from '../src/sim/day.js';
import { judge } from '../src/sim/judge.js';

console.log(`Node ${process.version}, ${cpus().length} cores\n`);
console.log('    boxes     plan    paint    cards      day    judge    total   memory   longest card');
for (const boxes of process.argv.slice(2).map(Number).filter(Boolean).concat(process.argv.length > 2 ? [] : [2400, 20000, 200000])) {
  const city = makeCity({ size: boxes > 5000 ? 'metro' : 'city', boxes });
  const times = [performance.now()];
  const lap = () => times.push(performance.now());
  const plan = makePlan(city);
  lap();
  const lids = paintLids(city, plan);
  lap();
  const cards = makeCards(plan, lids, ALL_MARKS);
  lap();
  const day = runDay(city, plan, lids, cards);
  lap();
  const result = judge(city, day);
  lap();
  const laps = times.slice(1).map((t, i) => t - (times[i] ?? 0));
  laps.push((times.at(-1) ?? 0) - (times[0] ?? 0));
  const longest = Math.max(...measureMemory(cards).map((m) => m.most));
  console.log(
    `${boxes.toLocaleString('en-IN').padStart(9)} ${laps.map((ms) => `${ms.toFixed(0)} ms`.padStart(8)).join(' ')} ${`${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`.padStart(8)} ${String(longest).padStart(8)} rules`,
  );
  if (result.counts.right !== boxes) console.log(`          ${JSON.stringify(result.counts)}`);
}
