import { at } from '../core/clock.js';

/**
 * How long things take, in minutes and kilometres per hour. These are round,
 * reasonable guesses for a made-up city, not measurements of a real service.
 */
export const TIMINGS = {
  startCollecting: at(9, 30),
  cycling: 11,
  atEachHome: 0.7,
  sortOneBox: 4 / 60,
  trainEvery: 6,
  firstTrain: at(6),
  trainSpeed: 42,
  stopAtStation: 0.5,
  boarding: 2,
  lastTrain: at(13, 30),
  /** A carrier who is still missing boxes leaves at this time anyway. */
  carriersLeave: at(12, 10),
  atEachOffice: 1,
  betweenFloors: 0.4,
  atEachDesk: 0.25,
  lunch: at(13),
  /** A box going round in circles is taken off after this many trains. */
  mostTrains: 8,
};

/** @typedef {typeof TIMINGS} Timings */
