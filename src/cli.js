#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { cityFromText, cityToText } from './city/file.js';
import { makeCity, SIZES } from './city/make.js';
import { ALL_MARKS } from './code/marks.js';
import { marksRead, measureMemory } from './code/measure.js';
import { runCity } from './run.js';
import { makeServer } from './server/server.js';
import { markLabel, Names, ruleText, tellDay, tellEnd, tellJourney } from './view/tell.js';

/** @typedef {import('./code/marks.js').MarkId} MarkId */

const HELP = `Lidmark: the marks painted on tiffin lids

  lidmark serve                  open the map on http://127.0.0.1:4370
  lidmark day                    run one morning and count what arrived
  lidmark follow T12             follow one box from door to desk
  lidmark card [platform:S1]     print a rule card, or the longest of each kind
  lidmark city --out my.json     write a made-up city to a file

Choosing a city:
  --size town|city|metro         240, 2,400 or 20,000 boxes (default: city)
  --seed 1                       a different number makes a different city
  --boxes 5000                   change the number of boxes
  --city my.json                 use a city from a file instead

Choosing what is painted:
  --without to,floor             leave marks off: ${ALL_MARKS.join(', ')}
`;

const { values, positionals } = readArguments();
const [command = 'help', argument] = positionals;

try {
  if (values.help || command === 'help') console.log(HELP);
  else if (command === 'serve') serve();
  else if (command === 'day') await day();
  else if (command === 'follow') await follow();
  else if (command === 'card') await card();
  else if (command === 'city') await city();
  else fail(`There is no command called "${command}". Try: lidmark help`);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        size: { type: 'string', default: 'city' },
        seed: { type: 'string', default: '1' },
        boxes: { type: 'string' },
        city: { type: 'string' },
        without: { type: 'string', default: '' },
        out: { type: 'string' },
        port: { type: 'string', default: '4370' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

async function loadCity() {
  if (values.city) return cityFromText(await readFile(values.city, 'utf8'));
  if (!(values.size in SIZES)) throw new Error(`There is no city size called "${values.size}". Use town, city or metro.`);
  const options = { size: /** @type {keyof typeof SIZES} */ (values.size), seed: whole(values.seed, '--seed') };
  return makeCity(values.boxes === undefined ? options : { ...options, boxes: whole(values.boxes, '--boxes') });
}

async function run() {
  const without = values.without.split(',').map((m) => m.trim()).filter(Boolean);
  for (const mark of without) {
    if (!ALL_MARKS.some((m) => m === mark)) throw new Error(`There is no mark called "${mark}". Use ${ALL_MARKS.join(', ')}.`);
  }
  return runCity(await loadCity(), { use: ALL_MARKS.filter((m) => !without.includes(m)) });
}

async function day() {
  const result = await run();
  const names = new Names(result.city);
  console.log(`${result.city.name}: ${tellDay(result)}\n`);
  const read = marksRead(result.cards);
  console.log(`Marks on each lid: ${result.use.length}`);
  for (const mark of result.use) console.log(`  ${markLabel(mark)}${read.has(mark) ? '' : ' (nobody reads it on the way to the office)'}`);
  console.log('\nThings to remember       cards   middle  longest  piles there');
  const titles = { platform: 'Platform crews', share: 'Sharing out', round: 'Carriers' };
  for (const load of measureMemory(result.cards)) {
    console.log(
      `  ${titles[load.kind].padEnd(20)} ${String(load.points).padStart(6)} ${String(load.typical).padStart(8)} ${String(load.most).padStart(8)} ${String(load.piles).padStart(12)}`,
    );
  }
  const { clashes } = result.cards;
  if (clashes.length > 0) {
    console.log(`\nThe code is ambiguous in ${clashes.length} places. For example:`);
    for (const clash of clashes.slice(0, 3)) {
      const options = clash.options.slice(0, 3).map((o) => `${names.pile(o.to, o.floor)} (${o.boxes})`);
      console.log(`  ${names.point(clash.point)}, lid shows ${clash.reading.join(', ') || 'nothing'}: ${options.join(' or ')}${clash.options.length > 3 ? ' or ...' : ''}`);
    }
  }
}

async function follow() {
  if (!argument) throw new Error('Which box? For example: lidmark follow T12');
  const result = await run();
  const names = new Names(result.city);
  const told = tellJourney(result, argument, names);
  const lid = result.lids.get(argument) ?? {};
  console.log(`Box ${argument}. On the lid: ${result.use.map((m) => `${markLabel(m).toLowerCase()} ${lid[m]}`).join(', ') || 'nothing'}\n`);
  for (const { time, text, rule } of told) {
    console.log(`${time.padStart(5)}  ${text}`);
    if (rule) console.log(`       The card says: ${rule}.`);
  }
  console.log(`\n${tellEnd(result, argument, names)}`);
}

async function card() {
  const result = await run();
  const names = new Names(result.city);
  const points = argument ? [argument] : measureMemory(result.cards).map((m) => m.worst);
  for (const point of points) {
    const found = result.cards.cards.get(point);
    if (!found) throw new Error(`There is no card called ${point}. Cards are called platform:S1, share:S1 or round:W1.`);
    console.log(`${names.point(point)}: ${found.rows.length} things to remember, ${found.piles} piles`);
    for (const row of found.rows) console.log(`  ${ruleText(row, names)}`);
    console.log('');
  }
}

async function city() {
  const text = cityToText(await loadCity());
  if (!values.out) return void process.stdout.write(text);
  await writeFile(values.out, text);
  console.log(`Wrote ${values.out}`);
}

function serve() {
  const port = whole(values.port, '--port');
  const server = makeServer();
  server.on('error', (error) => fail('code' in error && error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port ${port + 1}` : error.message));
  server.listen(port, '127.0.0.1', () => console.log(`Lidmark is on http://127.0.0.1:${port}`));
}

/** @param {string} text @param {string} flag */
function whole(text, flag) {
  if (!/^\d{1,9}$/.test(text)) throw new Error(`${flag} must be a whole number.`);
  return Number(text);
}

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(message);
  process.exit(1);
}
