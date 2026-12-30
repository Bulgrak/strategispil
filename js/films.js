// The films on the CD, as far as the player has given them to the page: two for each game, one about its history and
// one about how to play it, and four short interviews (interview.js).

import { readAvi } from './avi.js';
import { HEIGHT, WIDTH } from './stage.js';

export const INTERVIEWS = [7000, 7001, 7002, 7003];
export const FILMS = [16500, 16600, 30500, 30600, 23500, 23600, ...INTERVIEWS];

// Where in the picture one sees a film: an interview in its frame, and any other one everywhere.
export const placeOf = (number) => (INTERVIEWS.includes(number) ? [420, 16] : [0, 0]);

// Returns what readAvi returns. If the page can't show a film, that comes out here, so that there may still be another
// one.
export function readFilm(number, bytes) {
  const film = readAvi(bytes), [x, y] = placeOf(number);
  if (x + film.width > WIDTH || y + film.height > HEIGHT) throw new Error('A film is too large');
  return film;
}

export class Films {
  // list: [{ number, size, read }], as cd.js and store.js promise it. read(0, size) promises all bytes of the film.
  // A film can be in the list twice: the second one is for when the first one can't be read.
  constructor(list = []) {
    this.all = new Map();
    for (const film of list) this.all.set(film.number, [...this.all.get(film.number) || [], film]);
    this.coming = new Map();           // what load() has promised and what isn't there yet
  }

  has(number) { return this.all.has(number); }

  get areAllThere() { return FILMS.every((number) => this.has(number)); }

  // How many bytes they have.
  get size() { return [...this.all.values()].reduce((sum, [{ size }]) => sum + size, 0); }

  // Promises what readFilm returns. A film that is still on its way, because somebody has ended it at once and wants to
  // see it after all, isn't read a second time.
  load(number) {
    const { all, coming } = this;
    if (!coming.has(number)) coming.set(number, loadOne(number, all.get(number)).finally(() => coming.delete(number)));
    return coming.get(number);
  }

  // It can't be shown, and there is no use in trying it again.
  giveUp(number) { this.all.delete(number); }
}

// Promises the first one of these that can be read and shown.
async function loadOne(number, films) {
  let wrong = null;
  for (const { size, read } of films) {
    try { return readFilm(number, await read(0, size)); } catch (error) { wrong ||= error; }
  }
  throw wrong;
}
