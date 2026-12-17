/** Made-up names. No real station, office or person is used. */

export const CITY_NAMES = ['Sagarpur', 'Motinagar', 'Kanchanbad', 'Neelgaon', 'Tarapuri', 'Chandawadi'];

const STATION_STARTS = [
  'Amba', 'Bel', 'Chikoo', 'Dhola', 'Gulmo', 'Harsi', 'Imli', 'Jamun', 'Kesar', 'Lotan', 'Maina',
  'Nimbu', 'Olan', 'Pipal', 'Rohan', 'Sura', 'Tulsi', 'Umber', 'Vela', 'Wada', 'Zari', 'Bhanu',
  'Chameli', 'Genda', 'Hiran', 'Kamal', 'Mogra', 'Pavan', 'Shankh', 'Titli',
];
const STATION_ENDS = ['vali', 'gaon', 'pada', 'wadi', 'bunder', 'nagar', 'kurli', 'sar'];

const BUILDING_STARTS = [
  'Amber', 'Banyan', 'Compass', 'Dawn', 'Ember', 'Falcon', 'Granite', 'Harbour', 'Indigo', 'Jasmine',
  'Kite', 'Lantern', 'Marigold', 'Neem', 'Orchid', 'Peacock', 'Quartz', 'River', 'Saffron', 'Teak',
  'Umbrella', 'Velvet', 'Willow', 'Yellowstone', 'Zenith',
];
const BUILDING_ENDS = ['House', 'Chambers', 'Court', 'Point', 'Bhavan', 'Centre', 'Towers', 'Mills', 'Annexe', 'Plaza'];

/** @param {import('../core/random.js').Random} random @param {number} count */
export function stationNames(random, count) {
  return distinct(random, STATION_STARTS, STATION_ENDS, '', count);
}

/** @param {import('../core/random.js').Random} random @param {number} count */
export function buildingNames(random, count) {
  return distinct(random, BUILDING_STARTS, BUILDING_ENDS, ' ', count);
}

/**
 * @param {import('../core/random.js').Random} random
 * @param {string[]} starts @param {string[]} ends @param {string} between @param {number} count
 */
function distinct(random, starts, ends, between, count) {
  const all = random.shuffle(starts.flatMap((a) => ends.map((b) => a + between + b)));
  // Different first halves come first, so a small city has no near-twins.
  /** @type {Map<string, number>} */
  const used = new Map();
  const ranked = all.map((name, i) => {
    const start = /** @type {string} */ (starts.find((s) => name.startsWith(s + between)));
    const turn = used.get(start) ?? 0;
    used.set(start, turn + 1);
    return { name, turn, i };
  });
  ranked.sort((a, b) => a.turn - b.turn || a.i - b.i);
  return Array.from({ length: count }, (_, i) => {
    const name = /** @type {{name: string}} */ (ranked[i % ranked.length]).name;
    const round = Math.floor(i / ranked.length);
    return round === 0 ? name : `${name} ${round + 1}`;
  });
}
