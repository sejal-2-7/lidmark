import { MARKS } from '../src/code/marks.js';
import { svg } from './svg.js';

/**
 * @typedef {import('../src/code/marks.js').Lid} Lid
 * @typedef {import('../src/code/marks.js').MarkId} MarkId
 */

/** @type {Record<string, string>} */
const ENAMEL = { red: '#b3202a', blue: '#1d4f9c', green: '#1c7a45', yellow: '#f2b632', white: '#ffffff', black: '#16211f' };

/** Every shape fits a 60 by 60 box around the middle. @type {Record<string, string>} */
const SHAPES = {
  cross: 'M-9-28H9V-9H28V9H9V28H-9V9H-28V-9H-9Z',
  circle: 'M0-28A28 28 0 1 1-.01-28ZM0-13A13 13 0 1 0 .01-13Z',
  triangle: 'M0-28 29 24H-29Z',
  square: 'M-25-25H25V25H-25Z',
  star: 'M0-30 8-10 29-9 12 4 18 25 0 13-18 25-12 4-29-9-8-10Z',
  arrow: 'M0-30 26-2H10V28H-10V-2H-26Z',
  bars: 'M-27-25H-15V25H-27ZM-6-25H6V25H-6ZM15-25H27V25H15Z',
  moon: 'M10-29A29 29 0 1 0 10 29A23 23 0 1 1 10-29Z',
};

/**
 * Paints a lid. Marks that nobody is reading at this moment fade back.
 * @param {SVGSVGElement} target @param {Lid} lid @param {readonly MarkId[]} reading
 */
export function drawLid(target, lid, reading) {
  /** @type {SVGElement[]} */
  const parts = [
    svg('circle', { cx: 120, cy: 120, r: 117, fill: '#8f9b9f' }),
    svg('circle', { cx: 120, cy: 120, r: 112, fill: '#dfe5e6' }),
    svg('circle', { cx: 120, cy: 120, r: 101, fill: '#b9c3c6' }),
    svg('circle', { cx: 120, cy: 120, r: 98, fill: '#cfd6d8' }),
  ];

  /** @param {MarkId} mark @param {(Node)[]} content */
  const paint = (mark, content) => {
    const faded = reading.length > 0 && !reading.includes(mark);
    parts.push(svg('g', { class: `paint${faded ? ' unread' : ''}`, 'data-mark': mark }, content));
  };
  if (lid.from) paint('from', [words(lid.from, 120, 48, 30, '#1d4f9c')]);
  if (lid.to) paint('to', [words(lid.to, 80, 112, lid.to.length > 1 ? 70 : 82, '#b3202a')]);
  if (lid.carrier) paint('carrier', sign(lid.carrier, 162, 110));
  if (lid.building) paint('building', [words(lid.building, 92, 178, lid.building.length > 3 ? 30 : 38, '#16211f')]);
  if (lid.floor) paint('floor', [words(lid.floor, 157, 178, 38, '#1c7a45')]);
  target.replaceChildren(...parts);

  const shown = MARKS.filter((m) => lid[m.id]).map((m) => `${m.label.toLowerCase()} ${lid[m.id]}`);
  target.setAttribute('aria-label', shown.length ? `Lid painted with ${shown.join(', ')}` : 'A lid with nothing painted on it');
}

/** @param {string} text @param {number} x @param {number} y @param {number} size @param {string} fill */
function words(text, x, y, size, fill) {
  return svg('text', { x, y, 'font-size': size, fill }, [text]);
}

/** A carrier's sign, such as "red cross" or "blue moon 2". @param {string} value @param {number} x @param {number} y */
function sign(value, x, y) {
  const [paint = '', shape = '', number] = value.split(' ');
  const fill = ENAMEL[paint] ?? '#16211f';
  const path = SHAPES[shape];
  if (!path) return [words(value, x, y, 20, fill)];
  /** @type {SVGElement[]} */
  const parts = [svg('path', { d: path, transform: `translate(${x} ${y})`, fill, 'fill-rule': 'evenodd', stroke: '#16211f', 'stroke-width': paint === 'white' || paint === 'yellow' ? 1.5 : 0 })];
  if (number) parts.push(words(number, x + 36, y - 24, 20, '#16211f'));
  return parts;
}
