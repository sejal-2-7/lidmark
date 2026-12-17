/**
 * @typedef {{id: string, name: string, x: number, y: number}} Station
 * @typedef {{id: string, name: string, colour: string, stations: string[]}} Line
 *   The stations are in the order a train calls at them.
 * @typedef {{id: string, station: string, x: number, y: number}} Home
 * @typedef {{id: string, name: string, station: string, x: number, y: number, floors: number}} Building
 * @typedef {{id: string, home: string, building: string, floor: number}} Customer
 *   One customer has one lunchbox, and the box has the customer's id.
 * @typedef {object} City
 * @property {string} name
 * @property {Station[]} stations
 * @property {Line[]} lines
 * @property {Home[]} homes
 * @property {Building[]} buildings
 * @property {Customer[]} customers
 */

export {};
