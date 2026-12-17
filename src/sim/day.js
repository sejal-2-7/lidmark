/**
 * One morning, from doorstep to desk.
 *
 * The people in this simulation are given what real ones have: the homes on
 * their round, a rule card, and the lid in their hands. They are never given
 * the address. The types say so as well: `Streets` has no customers in it, and
 * a carrier is told how many boxes to wait for but not which. If a box reaches
 * the right desk, the paint did it.
 */

import { nearestFirst } from '../core/geometry.js';
import { TimeQueue } from '../core/queue.js';
import { readLid } from '../code/cards.js';
import { name } from '../plan/plan.js';
import { TIMINGS } from './timings.js';
import { Timetable } from './trains.js';

/**
 * @typedef {Omit<import('../city/types.js').City, 'customers'>} Streets
 * @typedef {Pick<import('../plan/plan.js').Plan, 'collectors' | 'carriers'>} Staff
 * @typedef {import('../code/cards.js').Cards} Cards
 * @typedef {import('../code/cards.js').Row} Row
 * @typedef {import('../code/marks.js').Lid} Lid
 * @typedef {import('./timings.js').Timings} Timings
 */

/**
 * @typedef {'picked up' | 'sorted' | 'train' | 'shared' | 'out' | 'delivered' | 'set aside'} What
 * @typedef {object} Step
 * @property {number} time
 * @property {What} what
 * @property {string} place           a station, home or building id
 * @property {string} [point]         whose card was used
 * @property {Row} [row]              the line on the card that fitted
 * @property {string} [who]           collector or carrier id
 * @property {string} [line]
 * @property {string} [to]            where the train takes it
 * @property {number} [arrives]
 * @property {number} [floor]
 * @property {string} [why]
 * @typedef {{building: string, floor: number, time: number} | {station: string, why: string, time: number}} End
 * @typedef {{steps: Step[], end: End}} Journey
 * @typedef {Map<string, Journey>} Day
 */

/**
 * @typedef {{kind: 'sort', station: string, boxes: string[], hands: number}} Sorting
 * @typedef {{kind: 'unload', station: string, train: string}} Unloading
 * @typedef {{kind: 'receive', carrier: string, boxes: string[]}} Receiving
 * @typedef {{kind: 'leave', carrier: string}} Leaving
 * @typedef {Sorting | Unloading | Receiving | Leaving} Event
 */

/**
 * @param {Streets} streets @param {Staff} staff
 * @param {Map<string, Lid>} lids @param {Cards} cards
 * @param {Partial<Timings>} [changes]
 * @returns {Day}
 */
export function runDay(streets, staff, lids, { cards }, changes = {}) {
  const timings = { ...TIMINGS, ...changes };
  const trains = new Timetable(streets, timings);
  const stations = new Map(streets.stations.map((s) => [s.id, s]));
  const homes = new Map(streets.homes.map((h) => [h.id, h]));
  const buildings = new Map(streets.buildings.map((b) => [b.id, b]));
  const carriers = new Map(staff.carriers.map((c) => [c.id, { ...c, holding: /** @type {string[]} */ ([]), gone: false }]));
  /** @type {Map<string, number>} */
  const carriersAt = new Map();
  for (const c of staff.carriers) carriersAt.set(c.station, (carriersAt.get(c.station) ?? 0) + 1);

  /** @type {TimeQueue<Event>} */
  const queue = new TimeQueue();
  /** @type {Map<string, Step[]>} */
  const steps = new Map();
  /** @type {Map<string, number>} */
  const rides = new Map();
  /** Boxes on a moving train, by train and the station where they get off. @type {Map<string, string[]>} */
  const onBoard = new Map();
  /** @type {Day} */
  const day = new Map();

  /** @param {string} box @param {Step} step */
  const note = (box, step) => /** @type {Step[]} */ (steps.get(box)).push(step);

  /** @param {string} box @param {End} end */
  const finish = (box, end) => {
    if (day.has(box)) throw new Error(`${box} finished its day twice.`);
    day.set(box, { steps: /** @type {Step[]} */ (steps.get(box)), end });
  };

  /** @param {string} box @param {string} station @param {number} time @param {string} why @param {string} [point] */
  const setAside = (box, station, time, why, point) => {
    note(box, { time, what: 'set aside', place: station, why, ...(point ? { point } : {}) });
    finish(box, { station, why, time });
  };

  for (const collector of staff.collectors) {
    const station = stations.get(collector.station);
    if (!station) throw new Error(`${collector.id} works at ${collector.station}, which does not exist.`);
    let time = timings.startCollecting;
    let here = /** @type {{x: number, y: number}} */ (station);
    for (const { box, home } of collector.pickups) {
      const door = homes.get(home);
      if (!door) throw new Error(`${collector.id} cannot find home ${home}.`);
      time += (Math.hypot(door.x - here.x, door.y - here.y) / timings.cycling) * 60 + timings.atEachHome;
      steps.set(box, [{ time, what: 'picked up', place: home, who: collector.id }]);
      here = door;
    }
    time += (Math.hypot(station.x - here.x, station.y - here.y) / timings.cycling) * 60;
    queue.push(time, { kind: 'sort', station: station.id, boxes: collector.pickups.map((p) => p.box), hands: 1 });
  }
  for (const carrier of staff.carriers) queue.push(timings.carriersLeave, { kind: 'leave', carrier: carrier.id });

  for (let next = queue.pop(); next; next = queue.pop()) {
    const { time, item } = next;
    if (item.kind === 'sort') sort(item, time);
    else if (item.kind === 'unload') unload(item, time);
    else if (item.kind === 'receive') receive(item, time);
    else leave(item.carrier, time);
  }
  return day;

  /** On the platform: which train, or is this the place? @param {Sorting} batch @param {number} start */
  function sort({ station, boxes, hands }, start) {
    const point = name.platform(station);
    const card = cards.get(point);
    const time = start + (boxes.length * timings.sortOneBox) / hands;
    /** @type {string[]} */
    const here = [];
    for (const box of boxes) {
      const found = card && readLid(card, lids.get(box) ?? {});
      if (!found) {
        setAside(box, station, time, 'nobody on the platform knows this mark', point);
        continue;
      }
      note(box, { time, what: 'sorted', place: station, point, row: found.row });
      if (found.to === name.here) {
        here.push(box);
        continue;
      }
      const [, line = '', to = ''] = found.to.split(':');
      const taken = (rides.get(box) ?? 0) + 1;
      rides.set(box, taken);
      if (taken > timings.mostTrains) {
        setAside(box, station, time, 'it keeps coming back to the same stations');
        continue;
      }
      const ride = trains.next(line, station, to, time + timings.boarding);
      if (!ride) {
        setAside(box, station, time, 'the last train has gone');
        continue;
      }
      note(box, { time: ride.leaves, what: 'train', place: station, line, to, arrives: ride.arrives });
      const key = `${ride.id}:${to}`;
      const load = onBoard.get(key);
      if (load) load.push(box);
      else {
        onBoard.set(key, [box]);
        queue.push(ride.arrives, { kind: 'unload', station: to, train: key });
      }
    }
    if (here.length > 0) share(station, here, time);
  }

  /** @param {Unloading} event @param {number} time */
  function unload({ station, train }, time) {
    const boxes = onBoard.get(train) ?? [];
    onBoard.delete(train);
    queue.push(time, { kind: 'sort', station, boxes, hands: handsAt(station) });
  }

  /** At the office station: whose round is this? @param {string} station @param {string[]} boxes @param {number} start */
  function share(station, boxes, start) {
    const point = name.share(station);
    const card = cards.get(point);
    const time = start + (boxes.length * timings.sortOneBox) / handsAt(station);
    /** @type {Map<string, string[]>} */
    const piles = new Map();
    for (const box of boxes) {
      const found = card && readLid(card, lids.get(box) ?? {});
      if (!found) {
        setAside(box, station, time, 'no carrier here uses this sign', point);
        continue;
      }
      const carrier = found.to.slice(found.to.indexOf(':') + 1);
      note(box, { time, what: 'shared', place: station, point, row: found.row, who: carrier });
      const pile = piles.get(carrier);
      if (pile) pile.push(box);
      else piles.set(carrier, [box]);
    }
    for (const [carrier, pile] of piles) queue.push(time, { kind: 'receive', carrier, boxes: pile });
  }

  /** @param {Receiving} event @param {number} time */
  function receive({ carrier: id, boxes }, time) {
    const carrier = carriers.get(id);
    if (!carrier) throw new Error(`There is no carrier ${id}.`);
    if (carrier.gone) {
      for (const box of boxes) setAside(box, carrier.station, time, 'the carrier had already left');
      return;
    }
    carrier.holding.push(...boxes);
    if (carrier.holding.length >= carrier.expected) leave(id, time);
  }

  /** The last stretch: every office on the round, then every floor. @param {string} id @param {number} start */
  function leave(id, start) {
    const carrier = carriers.get(id);
    const station = carrier && stations.get(carrier.station);
    if (!carrier || !station || carrier.gone) return;
    carrier.gone = true;
    const point = name.round(id);
    const card = cards.get(point);
    /** @type {Map<string, {box: string, floor: number, row: Row}[]>} */
    const byOffice = new Map();
    for (const box of carrier.holding) {
      const found = card && readLid(card, lids.get(box) ?? {});
      const office = found && buildings.get(found.to.slice(found.to.indexOf(':') + 1));
      if (!found || !office) {
        setAside(box, station.id, start, 'the carrier does not know this building', point);
        continue;
      }
      if (found.floor === null || found.floor > office.floors) {
        setAside(box, station.id, start, 'the building has no such floor', point);
        continue;
      }
      note(box, { time: start, what: 'out', place: station.id, point, row: found.row, who: id });
      const drop = { box, floor: found.floor, row: found.row };
      const drops = byOffice.get(office.id);
      if (drops) drops.push(drop);
      else byOffice.set(office.id, [drop]);
    }
    const offices = [...byOffice].map(([office, drops]) => {
      const { x, y } = /** @type {{x: number, y: number}} */ (buildings.get(office));
      return { office, drops, x, y };
    });
    let time = start;
    let here = /** @type {{x: number, y: number}} */ (station);
    for (const stop of nearestFirst(station, offices).order) {
      time += (Math.hypot(stop.x - here.x, stop.y - here.y) / timings.cycling) * 60 + timings.atEachOffice;
      here = stop;
      let floor = 0;
      for (const drop of stop.drops.sort((a, b) => a.floor - b.floor)) {
        if (drop.floor !== floor) time += timings.betweenFloors;
        floor = drop.floor;
        time += timings.atEachDesk;
        note(drop.box, { time, what: 'delivered', place: stop.office, floor, who: id });
        finish(drop.box, { building: stop.office, floor, time });
      }
    }
  }

  /** @param {string} station */
  function handsAt(station) {
    return Math.max(4, carriersAt.get(station) ?? 0);
  }
}
