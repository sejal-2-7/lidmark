/**
 * Says what happened to a box in plain sentences. Used by the page and by the
 * command line, so both always tell the same story.
 */

import { clock } from '../core/clock.js';
import { MARKS } from '../code/marks.js';
import { kindOf } from '../code/cards.js';

/**
 * @typedef {import('../run.js').Run} Run
 * @typedef {import('../sim/day.js').Step} Step
 * @typedef {import('../code/marks.js').MarkId} MarkId
 * @typedef {{time: string, text: string, rule: string | null, reads: readonly MarkId[], step: Step}} Told
 */

/** Looks up names for ids. */
export class Names {
  /** @param {import('../city/types.js').City} city */
  constructor(city) {
    this.stations = new Map(city.stations.map((s) => [s.id, s]));
    this.lines = new Map(city.lines.map((l) => [l.id, l]));
    this.homes = new Map(city.homes.map((h) => [h.id, h]));
    this.buildings = new Map(city.buildings.map((b) => [b.id, b]));
  }

  /** @param {string | undefined} id */
  station(id) {
    return this.stations.get(id ?? '')?.name ?? String(id);
  }

  /** @param {string | undefined} id */
  line(id) {
    return this.lines.get(id ?? '')?.name ?? String(id);
  }

  /** @param {string | undefined} id */
  building(id) {
    return this.buildings.get(id ?? '')?.name ?? String(id);
  }

  /** What a pile is called out loud. @param {string} pile @param {number | 'as marked' | null} [floor] */
  pile(pile, floor = null) {
    const [kind, a, b] = pile.split(':');
    if (kind === 'here') return 'it gets off here';
    if (kind === 'train') return `${this.line(a)} to ${this.station(b)}`;
    if (kind === 'carrier') return `carrier ${a}`;
    if (kind === 'office') {
      if (floor === null) return this.building(a);
      return `${this.building(a)}, ${floor === 'as marked' ? 'the floor painted on the lid' : `floor ${floor}`}`;
    }
    return pile;
  }

  /** Whose card it is. @param {string} point */
  point(point) {
    const id = point.slice(point.indexOf(':') + 1);
    const kind = kindOf(point);
    if (kind === 'platform') return `Platform crew at ${this.station(id)}`;
    if (kind === 'share') return `Sharing out at ${this.station(id)}`;
    return `Carrier ${id}`;
  }
}

/** @param {Run} run @param {string} box @param {Names} [names] @returns {Told[]} */
export function tellJourney(run, box, names = new Names(run.city)) {
  const journey = run.day.get(box);
  if (!journey) throw new Error(`There is no box called ${box}.`);
  return journey.steps.map((step) => tellStep(run, box, step, names));
}

/** @param {Run} run @param {string} box @param {Step} step @param {Names} names @returns {Told} */
function tellStep(run, box, step, names) {
  const time = clock(step.time);
  const card = step.point ? run.cards.cards.get(step.point) : undefined;
  const reads = card?.reads ?? [];
  const lid = run.lids.get(box) ?? {};
  const seen = reads.map((m) => lid[m] ?? '').join(', ');
  const rule = step.row ? ruleText(step.row, names) : null;
  const looks = reads.length ? `reads ${seen}` : 'finds nothing painted to go by, and does what is usual';

  /** @param {string} text */
  const told = (text) => ({ time, text, rule, reads, step });
  switch (step.what) {
    case 'picked up':
      return told(`Collector ${step.who} picks it up at home, near ${names.station(names.homes.get(step.place)?.station)}.`);
    case 'sorted':
      return told(`The platform crew at ${names.station(step.place)} ${looks}.`);
    case 'train':
      return told(`It leaves on the ${names.line(step.line)} and reaches ${names.station(step.to)} at ${clock(step.arrives ?? 0)}.`);
    case 'shared':
      return told(`Sharing out at ${names.station(step.place)}, somebody ${looks}, and hands it to carrier ${step.who}.`);
    case 'out':
      return told(`Carrier ${step.who} ${looks}, and sets out.`);
    case 'delivered':
      return told(`It is put down at ${names.building(step.place)}, floor ${step.floor}.`);
    case 'set aside':
      return told(`It is set aside at ${names.station(step.place)}: ${step.why}.`);
  }
}

/** One row of a card as a sentence. @param {import('../code/cards.js').Row} row @param {Names} names */
export function ruleText(row, names) {
  const pile = names.pile(row.to, row.floor);
  const shows = row.reading.filter((r) => r !== '*').join(', ');
  return shows ? `${shows}: ${pile}` : `Every lid: ${pile}`;
}

/** @param {Run} run @param {string} box @param {Names} [names] */
export function tellEnd(run, box, names = new Names(run.city)) {
  const customer = run.city.customers.find((c) => c.id === box);
  const verdict = run.result.verdicts.get(box);
  if (!customer || !verdict) throw new Error(`There is no box called ${box}.`);
  const desk = `${names.building(customer.building)}, floor ${customer.floor}`;
  switch (verdict) {
    case 'right':
      return `Right. It was meant for ${desk}.`;
    case 'late':
      return `The right desk, but after lunch had started: ${desk}.`;
    case 'wrong':
      return `Wrong. It was meant for ${desk}.`;
    case 'set aside':
      return `Nobody eats this one. It was meant for ${desk}.`;
  }
}

/** The whole morning in a sentence or two. @param {Run} run */
export function tellDay(run) {
  const { counts, boxes, last } = run.result;
  const all = boxes.toLocaleString('en-IN');
  if (counts.right === boxes) return `All ${all} boxes reached the right desk, the last one at ${clock(last ?? 0)}.`;
  const parts = [
    counts.late ? `${counts.late.toLocaleString('en-IN')} came late` : '',
    counts.wrong ? `${counts.wrong.toLocaleString('en-IN')} went to the wrong desk` : '',
    counts['set aside'] ? `${counts['set aside'].toLocaleString('en-IN')} were set aside` : '',
  ].filter(Boolean);
  return `${counts.right.toLocaleString('en-IN')} of ${all} boxes reached the right desk in time. ${sentence(parts)}.`;
}

/** @param {string[]} parts */
function sentence(parts) {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** @param {MarkId} id */
export const markLabel = (id) => MARKS.find((m) => m.id === id)?.label ?? id;
