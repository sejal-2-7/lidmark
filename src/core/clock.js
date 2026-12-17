/** Times are minutes after midnight. */

/** @param {number} hours @param {number} [minutes] */
export const at = (hours, minutes = 0) => hours * 60 + minutes;

/** Rounds down, so a train is never shown leaving before it does. @param {number} time */
export function clock(time) {
  const whole = Math.floor(time + 1e-9);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
