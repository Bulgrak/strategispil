// The films on the CD, as far as the player has given them to the page: two for each game, one about its history and
// one about how to play it, and four short interviews (interview.js).

import { readAvi } from './avi.js';

export const INTERVIEWS = [7000, 7001, 7002, 7003];
export const FILMS = [16500, 16600, 30500, 30600, 23500, 23600, ...INTERVIEWS];

export class Films {
  // list: [{ number, size, read }], as cd.js and store.js promise it. read(0, size) promises all bytes of the film.
  constructor(list = []) { this.all = new Map(list.map((film) => [film.number, film])); }

  has(number) { return this.all.has(number); }

  get areAllThere() { return FILMS.every((number) => this.has(number)); }

  // How many bytes they have.
  get size() { return [...this.all.values()].reduce((sum, { size }) => sum + size, 0); }

  // Promises what readAvi returns. If that isn't possible, there is no use in trying it again.
  async load(number) {
    const { size, read } = this.all.get(number);
    try { return readAvi(await read(0, size)); } catch (error) { this.all.delete(number); throw error; }
  }
}
