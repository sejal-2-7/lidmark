import { cityFromText, cityToText } from '../src/city/file.js';
import { makeCity, SIZES } from '../src/city/make.js';
import { ALL_MARKS, MARKS } from '../src/code/marks.js';
import { marksRead, measureMemory } from '../src/code/measure.js';
import { kindOf } from '../src/code/cards.js';
import { name } from '../src/plan/plan.js';
import { runCity } from '../src/run.js';
import { Names, tellDay, tellEnd, tellJourney } from '../src/view/tell.js';
import { drawLid } from './lid.js';
import { CityMap } from './map.js';

/**
 * @typedef {import('../src/city/types.js').City} City
 * @typedef {import('../src/run.js').Run} Run
 * @typedef {import('../src/code/marks.js').MarkId} MarkId
 */

/** @template {Element} T @param {string} id @param {new () => T} type @returns {T} */
function get(id, type) {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`The page has no ${id}.`);
  return element;
}

const page = {
  size: get('size', HTMLSelectElement),
  seed: get('seed', HTMLInputElement),
  file: get('file', HTMLInputElement),
  headline: get('headline', HTMLElement),
  detail: get('detail', HTMLElement),
  marks: get('marks', HTMLFieldSetElement),
  box: get('box', HTMLInputElement),
  lost: get('lost-box', HTMLButtonElement),
  lid: get('lid', SVGSVGElement),
  time: get('step-time', HTMLElement),
  text: get('step-text', HTMLElement),
  rule: get('step-rule', HTMLElement),
  back: get('back', HTMLButtonElement),
  next: get('next', HTMLButtonElement),
  steps: get('steps', HTMLOListElement),
  ending: get('ending', HTMLElement),
  loads: get('loads', HTMLTableSectionElement),
  card: get('card', HTMLElement),
};

const map = new CityMap(get('map', SVGSVGElement), (station) => {
  // An office station has two cards. Choosing it again turns to the other one.
  const platform = name.platform(station);
  const share = name.share(station);
  const { cards } = needRun().cards;
  showCard(!cards.has(platform) || (state.card === platform && cards.has(share)) ? share : platform);
});

const state = {
  /** @type {City | undefined} */ fileCity: undefined,
  /** @type {Run | undefined} */ run: undefined,
  /** @type {Names | undefined} */ names: undefined,
  /** @type {import('../src/view/tell.js').Told[]} */ told: [],
  box: '',
  step: 0,
  card: '',
};

function needRun() {
  if (!state.run || !state.names) throw new Error('The morning has not been worked out yet.');
  return { ...state.run, run: state.run, names: state.names };
}

/* The morning */

/** @param {{keepCity?: boolean, box?: string, step?: number}} [options] */
function runMorning({ keepCity = false, box, step } = {}) {
  const before = state.run;
  const use = ALL_MARKS.filter((m) => markBox(m).checked);
  /** @type {City} */
  let city;
  if (keepCity && before) city = before.city;
  else if (page.size.value === 'file' && state.fileCity) city = state.fileCity;
  else city = makeCity({ size: /** @type {keyof typeof SIZES} */ (page.size.value), seed: page.seed.valueAsNumber });

  const run = runCity(city, { use });
  state.run = run;
  state.names = new Names(city);
  if (!keepCity || !before) map.drawCity(run);
  showDay(run);
  showLoads(run);
  const wanted = box ?? (keepCity ? state.box : '');
  followBox(run.day.has(wanted) ? wanted : longestJourney(run), step ?? 0);
}

/** Lets the browser show that something is happening before a large city blocks it. @param {() => void} work */
function soon(work) {
  page.headline.textContent = 'Working out the morning…';
  requestAnimationFrame(() => setTimeout(() => {
    try {
      work();
    } catch (error) {
      trouble(error);
    }
  }));
}

/** @param {unknown} error */
function trouble(error) {
  page.headline.textContent = error instanceof Error ? error.message : String(error);
  page.headline.classList.add('trouble');
  page.detail.textContent = state.run ? 'The city you had open is still here.' : '';
}

/** @param {Run} run */
function showDay(run) {
  const { counts, boxes } = run.result;
  page.headline.textContent = tellDay(run);
  page.headline.classList.toggle('trouble', counts.right !== boxes);
  const { clashes } = run.cards;
  const unread = run.use.filter((m) => !marksRead(run.cards).has(m)).map((m) => label(m).toLowerCase());
  const first = clashes[0];
  const names = /** @type {Names} */ (state.names);
  page.detail.textContent = first
    ? `The code is ambiguous in ${clashes.length} ${clashes.length === 1 ? 'place' : 'places'}. ${names.point(first.point)} cannot tell ${first.options[0]?.boxes} boxes from ${sum(first.options.slice(1))} others that look the same but belong elsewhere.`
    : `${run.city.name} has ${run.plan.collectors.length} collectors and ${run.plan.carriers.length} carriers. Nobody is told an address: they only see the lids.${unread.length ? ` Nobody reads the ${unread.join(' or ')} mark on the way to the office.` : ''}`;
  page.lost.hidden = counts.right === boxes;
}

/** @param {{boxes: number}[]} options */
const sum = (options) => options.reduce((total, o) => total + o.boxes, 0);

/** @param {MarkId} id */
const label = (id) => MARKS.find((m) => m.id === id)?.label ?? id;

/** @param {MarkId} id */
const markBox = (id) => get(`mark-${id}`, HTMLInputElement);

/* One box */

/** @param {Run} run */
function longestJourney(run) {
  let best = '';
  let most = 0;
  for (const [box, { steps }] of run.day) {
    if (steps.length > most) {
      best = box;
      most = steps.length;
    }
  }
  return best;
}

/** @param {string} box @param {number} [step] */
function followBox(box, step = 0) {
  const { run, names } = needRun();
  state.told = tellJourney(run, box, names);
  state.box = box;
  page.box.value = box;
  page.steps.replaceChildren(
    ...state.told.map(({ time, text }, i) => {
      const button = make('button', { type: 'button' }, [make('span', {}, [time]), make('span', {}, [text])]);
      button.addEventListener('click', () => showStep(i));
      return make('li', {}, [button]);
    }),
  );
  page.ending.textContent = tellEnd(run, box, names);
  page.ending.classList.toggle('trouble', run.result.verdicts.get(box) !== 'right');
  showStep(step);
}

/** @param {number} wanted */
function showStep(wanted) {
  const { run } = needRun();
  const at = Math.min(Math.max(0, wanted), state.told.length - 1);
  const told = state.told[at];
  if (!told) return;
  state.step = at;
  page.time.textContent = told.time;
  page.text.textContent = told.text;
  page.rule.textContent = told.rule ? `The card says: ${told.rule}.` : '';
  page.back.disabled = at === 0;
  page.next.disabled = at === state.told.length - 1;
  [...page.steps.querySelectorAll('button')].forEach((b, i) => {
    if (i === at) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  drawLid(page.lid, run.lids.get(state.box) ?? {}, told.reads);
  map.drawJourney(state.told, at);
  showCard(told.step.point ?? state.card);
  remember();
}

/* Rule cards */

/** @param {Run} run */
function showLoads(run) {
  const titles = { platform: 'Platform crews', share: 'Sharing out at a station', round: 'Carriers' };
  page.loads.replaceChildren(
    ...measureMemory(run.cards).map((load) => {
      const button = make('button', { type: 'button' }, [count(load.most, 'rule')]);
      button.addEventListener('click', () => showCard(load.worst));
      return make('tr', {}, [
        make('td', {}, [titles[load.kind]]),
        make('td', {}, [String(load.points)]),
        make('td', {}, [button]),
        make('td', {}, [String(load.piles)]),
      ]);
    }),
  );
}

/** @param {string} point */
function showCard(point) {
  const { cards, names } = needRun();
  const card = cards.cards.get(point) ?? cards.cards.values().next().value;
  if (!card) return;
  state.card = card.point;
  map.markStation(kindOf(card.point) === 'round' ? undefined : card.point.split(':')[1]);
  const used = state.told[state.step]?.step;
  const clashes = cards.clashes.filter((c) => c.point === card.point).length;
  const rows = card.rows.map((row) => {
    const shows = row.reading.filter((r) => r !== '*').join(', ') || 'Every lid';
    const line = make('li', {}, [make('b', {}, [shows]), make('span', {}, [names.pile(row.to, row.floor)])]);
    if (used?.point === card.point && used.row === row) line.className = 'used';
    return line;
  });
  const list = make('ul', { class: 'rows', tabindex: '0', 'aria-label': 'Rules on this card' }, rows);
  page.card.replaceChildren(
    make('h3', {}, [names.point(card.point)]),
    make('p', {}, [`${count(card.rows.length, 'rule')} to remember, for ${count(card.piles, 'pile')}.`]),
    ...(clashes ? [make('p', { class: 'clash' }, [`${count(clashes, 'rule')} here ${clashes === 1 ? 'is a guess' : 'are guesses'}: boxes that look the same belong on different piles.`])] : []),
    list,
  );
  const line = list.querySelector('.used');
  if (line instanceof HTMLElement) list.scrollTop = line.offsetTop - list.offsetTop - list.clientHeight / 2;
}

/** @param {number} n @param {string} thing */
const count = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {Record<string, string>} [attributes] @param {(Node | string)[]} [children]
 */
function make(tag, attributes = {}, children = []) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.append(...children);
  return element;
}

/* The address bar remembers where you are, so a puzzling box can be shared as a link. */

function remember() {
  if (page.size.value === 'file') return history.replaceState(null, '', location.pathname);
  const off = ALL_MARKS.filter((m) => !markBox(m).checked).join(',');
  const parts = new URLSearchParams({ size: page.size.value, seed: page.seed.value, box: state.box, step: String(state.step) });
  if (off) parts.set('without', off);
  history.replaceState(null, '', `#${parts}`);
}

function start() {
  page.marks.append(
    ...MARKS.map((mark) => {
      const box = make('input', { type: 'checkbox', id: `mark-${mark.id}` });
      box.checked = true;
      box.addEventListener('change', () => soon(() => runMorning({ keepCity: true })));
      return make('label', { title: `Says ${mark.meaning}` }, [box, mark.label]);
    }),
  );

  const asked = new URLSearchParams(location.hash.slice(1));
  const size = asked.get('size') ?? '';
  if (Object.hasOwn(SIZES, size)) page.size.value = size;
  if (/^\d{1,6}$/.test(asked.get('seed') ?? '')) page.seed.value = asked.get('seed') ?? '1';
  for (const mark of (asked.get('without') ?? '').split(',')) {
    const known = ALL_MARKS.find((m) => m === mark);
    if (known) markBox(known).checked = false;
  }
  const step = Number(asked.get('step') ?? 0);

  get('city-form', HTMLFormElement).addEventListener('submit', (event) => {
    event.preventDefault();
    if (page.seed.checkValidity()) soon(runMorning);
  });
  page.size.addEventListener('change', () => soon(runMorning));
  page.seed.addEventListener('change', () => {
    if (!page.seed.reportValidity()) return;
    if (page.size.value === 'file') page.size.value = 'city';
    soon(runMorning);
  });
  get('another', HTMLButtonElement).addEventListener('click', () => {
    page.seed.value = String((page.seed.valueAsNumber || 0) + 1);
    if (page.size.value === 'file') page.size.value = 'city';
    soon(runMorning);
  });
  get('open', HTMLButtonElement).addEventListener('click', () => page.file.click());
  page.file.addEventListener('change', openFile);
  get('save', HTMLButtonElement).addEventListener('click', saveFile);

  get('box-form', HTMLFormElement).addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = page.box.value.trim();
    const box = [typed, typed.toUpperCase()].find((b) => needRun().day.has(b));
    page.box.setCustomValidity(box ? '' : `There is no box called ${typed || 'that'}. Try T1.`);
    if (box) followBox(box);
    else page.box.reportValidity();
  });
  page.box.addEventListener('input', () => page.box.setCustomValidity(''));
  get('any-box', HTMLButtonElement).addEventListener('click', () => followBox(any([...needRun().day.keys()])));
  page.lost.addEventListener('click', () => {
    followBox(any([...needRun().result.verdicts].filter(([, v]) => v !== 'right').map(([box]) => box)));
  });
  page.back.addEventListener('click', () => showStep(state.step - 1));
  page.next.addEventListener('click', () => showStep(state.step + 1));

  soon(() => runMorning({ box: asked.get('box') ?? '', step: Number.isInteger(step) ? step : 0 }));
}

/** @param {string[]} items */
const any = (items) => items[Math.floor(Math.random() * items.length)] ?? '';

async function openFile() {
  const file = page.file.files?.[0];
  page.file.value = '';
  if (!file) return;
  const before = page.size.value;
  try {
    if (file.size > 64_000_000) throw new Error('This file is larger than 64 MB, which is too large to open here.');
    state.fileCity = cityFromText(await file.text());
    page.size.querySelector('option[value="file"]')?.removeAttribute('hidden');
    page.size.value = 'file';
    runMorning();
  } catch (error) {
    page.size.value = before;
    trouble(error);
  }
}

function saveFile() {
  const { city } = needRun();
  const url = URL.createObjectURL(new Blob([cityToText(city)], { type: 'application/json' }));
  const link = make('a', { href: url, download: `${city.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'city'}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

start();
