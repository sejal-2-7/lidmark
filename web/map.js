import { boxOf, placeLabels } from '../src/view/labels.js';
import { svg } from './svg.js';

/**
 * @typedef {import('../src/run.js').Run} Run
 * @typedef {import('../src/view/tell.js').Told} Told
 * @typedef {{x: number, y: number}} Point
 */

/** The railway map, with one box drawn on top of it. */
export class CityMap {
  /** @param {SVGSVGElement} target @param {(station: string) => void} choose */
  constructor(target, choose) {
    this.target = target;
    this.choose = choose;
    /** @type {Map<string, Point>} */
    this.places = new Map();
    this.overlay = svg('g');
    this.here = svg('g', { class: 'here' });
    /** @type {Map<string, SVGGElement>} */
    this.stops = new Map();
  }

  /** @param {Run} run */
  drawCity({ city }) {
    // North is up on the map, but down in SVG, so y is turned over here and nowhere else.
    const flip = (/** @type {Point} */ p) => ({ x: p.x, y: -p.y });
    this.places = new Map([...city.stations, ...city.homes, ...city.buildings].map((p) => [p.id, flip(p)]));
    const stations = city.stations.map((s) => ({ ...s, ...flip(s) }));
    const ys = stations.map((s) => s.y);
    const span = Math.max(...ys) - Math.min(...ys) || 1;
    /** Things stay the same size on the screen, however large the city is. */
    this.unit = span / 30;
    const u = this.unit;

    const letters = u * 0.78;
    /** @type {[Point, Point][]} */
    const tracks = city.lines.flatMap((l) =>
      l.stations.slice(1).map((s, i) => /** @type {[Point, Point]} */ ([this.places.get(l.stations[i] ?? ''), this.places.get(s)])),
    );
    const labels = placeLabels(stations, letters, tracks);

    // The frame is made to fit the names as well as the stations.
    const boxes = stations.map((s, i) => boxOf(s.name, /** @type {NonNullable<typeof labels[number]>} */ (labels[i]), letters));
    const left = Math.min(...boxes.map((b) => b.x), ...stations.map((s) => s.x - u * 1.5)) - u;
    const right = Math.max(...boxes.map((b) => b.x + b.width), ...stations.map((s) => s.x + u * 1.5)) + u;
    const top = Math.min(...ys) - u * 2;
    this.target.setAttribute('viewBox', `${left} ${top} ${right - left} ${span + u * 4}`);

    const dots = (/** @type {{id: string}[]} */ items) =>
      items.map((p) => this.places.get(p.id)).map((p) => (p ? `M${p.x.toFixed(2)} ${p.y.toFixed(2)}h0` : '')).join('');

    this.stops = new Map(
      stations.map((s, i) => {
        const label = /** @type {NonNullable<typeof labels[number]>} */ (labels[i]);
        const lines = city.lines.filter((l) => l.stations.includes(s.id)).length;
        const stop = svg('g', { class: 'stop', tabindex: 0, role: 'button', 'aria-label': `${s.name}, rule card` }, [
          svg('circle', { cx: s.x, cy: s.y, r: u * (lines > 1 ? 0.42 : 0.28), 'stroke-width': u * 0.11 }),
          svg('text', { x: label.x, y: label.y, 'text-anchor': label.anchor, 'font-size': letters, 'stroke-width': u * 0.2 }, [s.name]),
        ]);
        stop.addEventListener('click', () => this.choose(s.id));
        stop.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          this.choose(s.id);
        });
        return /** @type {const} */ ([s.id, stop]);
      }),
    );
    this.here = svg('g', { class: 'here' }, [
      svg('circle', { r: u * 0.62, 'stroke-width': u * 0.12 }),
      svg('circle', { r: u * 0.26, class: 'dot' }),
    ]);
    this.overlay = svg('g');
    this.target.replaceChildren(
      svg('path', { class: 'homes', d: dots(city.homes), 'stroke-width': u * 0.11, 'stroke-linecap': 'round' }),
      svg('path', { class: 'offices', d: dots(city.buildings), 'stroke-width': u * 0.2, 'stroke-linecap': 'square' }),
      ...city.lines.map((l) =>
        svg('path', { class: 'track', stroke: l.colour, 'stroke-width': u * 0.26, d: path(l.stations.map((s) => this.places.get(s))) }, [
          svg('title', {}, [l.name]),
        ]),
      ),
      this.overlay,
      ...this.stops.values(),
      this.here,
    );
    this.city = city;
  }

  /** @param {string | undefined} station */
  markStation(station) {
    for (const [id, stop] of this.stops) stop.classList.toggle('chosen', id === station);
  }

  /** Draws the way travelled so far, and the rest of it dotted. @param {Told[]} told @param {number} at */
  drawJourney(told, at) {
    const u = this.unit ?? 1;
    const legs = told.map((t) => this.#leg(t));
    const done = legs.slice(0, at + 1).flat();
    const ahead = [...done.slice(-1), ...legs.slice(at + 1).flat()];
    const start = legs[0]?.[0];
    const last = told.at(-1);
    const end = last?.step.what === 'delivered' ? this.places.get(last.step.place) : undefined;
    /** @type {SVGElement[]} */
    const parts = [
      svg('path', { class: 'trail ahead', d: path(ahead), 'stroke-width': u * 0.2 }),
      svg('path', { class: 'trail', d: path(done), 'stroke-width': u * 0.36 }),
    ];
    if (start) parts.push(svg('circle', { class: 'door', cx: start.x, cy: start.y, r: u * 0.3 }));
    if (end) parts.push(svg('rect', { class: 'desk', x: end.x - u * 0.3, y: end.y - u * 0.3, width: u * 0.6, height: u * 0.6 }));
    this.overlay.replaceChildren(...parts);
    const here = done.at(-1);
    if (here) this.here.style.transform = `translate(${here.x}px, ${here.y}px)`;
  }

  /** The points passed in one step. A train follows its line through every station. @param {Told} told @returns {Point[]} */
  #leg({ step }) {
    const from = this.places.get(step.place);
    if (step.what !== 'train') return from ? [from] : [];
    const calls = this.city?.lines.find((l) => l.id === step.line)?.stations ?? [];
    const a = calls.indexOf(step.place);
    const b = calls.indexOf(step.to ?? '');
    const between = a < b ? calls.slice(a, b + 1) : calls.slice(b, a + 1).reverse();
    return between.flatMap((s) => this.places.get(s) ?? []);
  }
}

/** @param {(Point | undefined)[]} points */
function path(points) {
  return points.flatMap((p) => (p ? [`${p.x.toFixed(3)} ${p.y.toFixed(3)}`] : [])).map((p, i) => (i === 0 ? 'M' : 'L') + p).join('');
}
