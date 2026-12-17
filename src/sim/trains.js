import { distance } from '../core/geometry.js';

/**
 * @typedef {import('../city/types.js').City} City
 * @typedef {{id: string, leaves: number, arrives: number}} Ride
 */

/** A plain timetable: on every line, a train each way every few minutes. */
export class Timetable {
  /**
   * @param {Pick<City, 'stations' | 'lines'>} city
   * @param {import('./timings.js').Timings} timings
   */
  constructor(city, timings) {
    this.timings = timings;
    const at = new Map(city.stations.map((s) => [s.id, s]));
    /** Minutes from each end of the line to each station. @type {Map<string, {up: Map<string, number>, down: Map<string, number>}>} */
    this.lines = new Map();
    for (const line of city.lines) {
      this.lines.set(line.id, { up: this.#offsets(line.stations, at), down: this.#offsets([...line.stations].reverse(), at) });
    }
  }

  /** @param {string[]} calls @param {Map<string, import('../city/types.js').Station>} at */
  #offsets(calls, at) {
    /** @type {Map<string, number>} */
    const offsets = new Map();
    let time = 0;
    calls.forEach((call, i) => {
      const here = at.get(call);
      const before = at.get(calls[i - 1] ?? '');
      if (here && before) time += (distance(before, here) / this.timings.trainSpeed) * 60 + this.timings.stopAtStation;
      offsets.set(call, time);
    });
    return offsets;
  }

  /**
   * The first train that can still be caught.
   * @param {string} line @param {string} from @param {string} to @param {number} ready
   * @returns {Ride | undefined} nothing, when the line does not go there or the day is over
   */
  next(line, from, to, ready) {
    const both = this.lines.get(line);
    if (!both || from === to) return undefined;
    for (const direction of /** @type {const} */ (['up', 'down'])) {
      const start = both[direction].get(from);
      const end = both[direction].get(to);
      if (start === undefined || end === undefined || end < start) continue;
      const { firstTrain, trainEvery, lastTrain } = this.timings;
      const n = Math.max(0, Math.ceil((ready - firstTrain - start) / trainEvery - 1e-9));
      const begins = firstTrain + n * trainEvery;
      if (begins + start > lastTrain) return undefined;
      return { id: `${line}:${direction}:${n}`, leaves: begins + start, arrives: begins + end };
    }
    return undefined;
  }
}
