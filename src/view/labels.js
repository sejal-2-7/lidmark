/**
 * Finds a free place for each station name, so that names do not cover each
 * other or the stations. Each label tries a few places around its station and
 * takes the one with the least in the way.
 * @typedef {{x: number, y: number, width: number, height: number}} Box
 * @typedef {{x: number, y: number, anchor: 'start' | 'middle' | 'end'}} Place
 */

/**
 * @param {readonly {name: string, x: number, y: number}[]} stations
 * @param {number} size  height of the letters
 * @param {readonly [{x: number, y: number}, {x: number, y: number}][]} [tracks]  stretches of line to keep clear of
 * @returns {Place[]}
 */
export function placeLabels(stations, size, tracks = []) {
  /** @type {Box[]} */
  const taken = stations.map((s) => ({ x: s.x - size / 2, y: s.y - size / 2, width: size, height: size }));
  for (const [a, b] of tracks) {
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      taken.push({ x: a.x + (b.x - a.x) * t - size / 8, y: a.y + (b.y - a.y) * t - size / 8, width: size / 4, height: size / 4 });
    }
  }
  return stations.map((s) => {
    const gap = size * 0.8;
    /** @type {Place[]} */
    const places = [
      { x: s.x + gap, y: s.y + size * 0.33, anchor: 'start' },
      { x: s.x - gap, y: s.y + size * 0.33, anchor: 'end' },
      { x: s.x + gap * 0.7, y: s.y + size * 1.25, anchor: 'start' },
      { x: s.x + gap * 0.7, y: s.y - size * 0.6, anchor: 'start' },
      { x: s.x - gap * 0.7, y: s.y + size * 1.25, anchor: 'end' },
      { x: s.x - gap * 0.7, y: s.y - size * 0.6, anchor: 'end' },
      { x: s.x, y: s.y + size * 1.7, anchor: 'middle' },
      { x: s.x, y: s.y - size * 0.95, anchor: 'middle' },
    ];
    let best = /** @type {Place} */ (places[0]);
    let least = Infinity;
    for (const place of places) {
      const box = boxOf(s.name, place, size);
      let covered = 0;
      for (const other of taken) covered += overlap(box, other);
      if (covered < least - 1e-9) {
        best = place;
        least = covered;
      }
    }
    taken.push(boxOf(s.name, best, size));
    return best;
  });
}

/** Roughly where a label ends up; letters are taken to be 0.6 as wide as they are high. @param {string} name @param {Place} place @param {number} size @returns {Box} */
export function boxOf(name, place, size) {
  const width = name.length * size * 0.6;
  const x = place.anchor === 'start' ? place.x : place.anchor === 'end' ? place.x - width : place.x - width / 2;
  return { x, y: place.y - size * 0.85, width, height: size * 1.05 };
}

/** The area two boxes share. @param {Box} a @param {Box} b */
export function overlap(a, b) {
  const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const high = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return wide > 0 && high > 0 ? wide * high : 0;
}
