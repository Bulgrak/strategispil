// Keeps the game's data file and the films on the device, so that the player has to choose the CD only once. They are
// stored in pieces in the browser's own databases (IndexedDB), and never sent anywhere.

import { GameData, PIECE } from './gamedata.js';

// The films have a database of their own. Older versions of the page don't know them, and one of those may still be
// open, or be the one that the browser has kept. It couldn't open a database that has got another store since.
const DATA = 'strategispil', FILMS = 'strategispil.films', STORE = 'cd';
// The keys of what is there besides the pieces. For the data file: how large it is, once all of it is there, and a
// number for the copy that was begun last. For the films: how large each one is, { number: bytes }.
const SIZE = 'size', COPY = 'copy', SIZES = 'sizes';

// Copies the data file from the CD. source: what findGameData returned. progress is told how many bytes there are now.
// It is too large to have all of it in memory. So whatever a copy that was interrupted has left doesn't count.
export async function keepGameData({ size, read }, progress) {
  const database = new Database(DATA), copy = Math.random();
  // If another window has begun a copy of its own meanwhile, or has removed everything, this one is over.
  const change = (what) => database.change((store) => when(store.get(COPY), (last) => {
    if (last === copy) what(store); else store.transaction.abort();
  }));
  try {
    await database.change((store) => { store.clear(); store.put(copy, COPY); });
    for (let at = 0; at < size; at += PIECE) {
      const piece = await read(at, Math.min(PIECE, size - at));
      await change((store) => store.put(piece, at / PIECE));
      progress(Math.min(size, at + PIECE));
    }
    await change((store) => store.put(size, SIZE));
  } catch (error) {
    // Perhaps there is no more space. What is there already would only take some of it.
    await change((store) => when(store.get(SIZE), (isThere) => { if (!isThere) store.clear(); })).catch(() => {});
    throw error;
  } finally { database.close(); }
  // Asks the browser not to clear it away when space runs short. It may refuse; the player can add the CD again.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// The same for films: a list of them, see cd.js. Each one takes the place of the one before it, all of it at once or
// not at all. So if it is interrupted, the ones that were finished count, and nothing is left of the others.
export async function keepFilms(films, progress) {
  const database = new Database(FILMS);
  try {
    // From now on, there is a list, see replaceFilm().
    await database.change((store) => when(store.get(SIZES), (sizes = {}) => store.put(sizes, SIZES)));
    let before = 0;
    for (const { number, size, read } of films) {
      const pieces = [];
      for (let at = 0; at < size; at += PIECE) {
        pieces.push(await read(at, Math.min(PIECE, size - at)));
        progress(before + Math.min(size, at + PIECE));
      }
      if (!await isThere(database, number, size, pieces)) {
        await database.change((store) => replaceFilm(store, number, size, pieces));
      }
      before += size;
    }
  } finally { database.close(); }
}

const keyOf = (number, n) => `${number} ${n}`;                 // of a piece of a film

// Whether this very film is there already. If it can't be read, it might as well be gone.
async function isThere(database, number, size, pieces) {
  const sizes = await database.get(SIZES);
  if (!sizes || sizes[number] !== size) return false;
  for (const [n, piece] of pieces.entries()) {
    const stored = await database.get(keyOf(number, n)).catch(() => null);
    if (!stored || stored.length !== piece.length || stored.some((byte, i) => byte !== piece[i])) return false;
  }
  return true;
}

// Within a change: puts a film in the place of the one that is there, or of what older versions have left of one.
function replaceFilm(store, number, size, pieces) {
  when(store.getAllKeys(), (keys) => {
    // Without a list, somebody has removed everything in another window meanwhile.
    if (!keys.includes(SIZES)) { store.transaction.abort(); return; }
    for (const key of keys) if (key.startsWith(keyOf(number, ''))) store.delete(key);
    for (const [n, piece] of pieces.entries()) store.put(piece, keyOf(number, n));
    when(store.get(SIZES), (sizes) => store.put({ ...sizes, [number]: size }, SIZES));
  });
}

// Within a change: does something with what comes of a request.
function when(request, then) { request.onsuccess = () => then(request.result); }

// Promises the stored data file as GameData, or null if there is none. instead(n), if there is such a thing, promises
// the n-th piece when it can't be read here.
export async function storedGameData(instead = null) {
  const database = new Database(DATA), size = await database.get(SIZE), stored = (n) => pieceIn(database, n);
  if (!size) { database.close(); return null; }
  return new GameData(size, instead ? (n) => stored(n).catch(() => instead(n)) : stored).open();
}

// Promises the films that are stored, as cd.js finds them on the CD. But one can only read all of a film.
export async function storedFilms() {
  const database = new Database(FILMS), sizes = Object.entries(await database.get(SIZES) || {});
  const there = new Set(await database.ask((store) => store.getAllKeys()));
  const films = sizes.map(([number, size]) => ({
    number: Number(number), size, keys: Array.from({ length: Math.ceil(size / PIECE) }, (_, n) => keyOf(number, n)),
  })).filter(({ keys }) => keys.every((key) => there.has(key)));                // version 1.1.0 could lose some
  if (!films.length) database.close();
  return films.map(({ number, size, keys }) => ({
    number, size,
    async read() {
      const all = new Uint8Array(size);
      for (const [n, key] of keys.entries()) all.set(await pieceIn(database, key), n * PIECE);
      return all;
    },
  }));
}

async function pieceIn(database, key) {
  const piece = await database.get(key);
  if (!piece) throw new Error('A piece of what was stored is missing');
  return piece;
}

// If one of the two can't be opened, the other one is cleared all the same.
export async function forgetGameData() {
  const done = await Promise.allSettled([DATA, FILMS].map(async (name) => {
    const database = new Database(name);
    try { await database.change((store) => store.clear()); } finally { database.close(); }
  }));
  for (const { reason } of done) if (reason) throw reason;
}

// One of the two databases, for as long as somebody needs it.
class Database {
  constructor(name) {
    this.name = name;
    this.opened = open(name);
  }

  get(key) { return this.ask((store) => store.get(key)); }

  // Promises what comes of a request: what(store).
  ask(what) {
    return this.attempt((database) => new Promise((resolve, reject) => {
      const request = what(database.transaction(STORE).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  }

  // Changes what is stored: what(store), all of it or nothing.
  change(what) {
    return this.attempt((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      what(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error('Not stored'));
    }));
  }

  // A phone can lose the connection to it, for example while the page is in the background. Whoever notices it first
  // opens it again for all.
  async attempt(what) {
    const { opened } = this;
    try { return await what(await opened); } catch {
      if (this.opened === opened) {
        this.close();
        this.opened = open(this.name);
      }
      return what(await this.opened);
    }
  }

  close() { this.opened.then((database) => database.close(), () => {}); }
}

function open(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The database is in use'));
  });
}
