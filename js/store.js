// Keeps the game's data file and the films on the device, so that the player has to choose the CD only once. They are
// stored in pieces in the browser's own databases (IndexedDB), and never sent anywhere.

import { GameData, PIECE } from './gamedata.js';

// The films have a database of their own. Older versions of the page don't know them, and one of those may still be
// open, or be the one that the browser has kept. It couldn't open a database that has got another store since.
const DATA = 'strategispil', FILMS = 'strategispil.films', STORE = 'cd';
const SIZES = 'sizes';                 // under this key: how large each film is, { number: bytes }

// Copies the data file from the CD. source: what findGameData returned. progress is told how many bytes there are now.
export async function keepGameData(source, progress) {
  const database = await open(DATA);
  try {
    await change(database, (store) => store.clear());
    await copy(source, database, (n) => n, progress);
    // The size comes last: without it, whatever a copy that was interrupted has left doesn't count.
    await change(database, (store) => store.put(source.size, 'size'));
  } finally { database.close(); }
  // Asks the browser not to clear it away when space runs short. It may refuse; the player can add the CD again.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// The same for films: a list of them, see cd.js. Those that are there already stay. If it is interrupted, the ones that
// were finished count.
export async function keepFilms(films, progress) {
  const database = await open(FILMS);
  try {
    const sizes = await read(database, SIZES) || {}, tell = () => change(database, (store) => store.put(sizes, SIZES));
    let before = 0;
    for (const film of films) {
      delete sizes[film.number];
      await tell();
      await copy(film, database, (n) => pieceOf(film.number, n), (bytes) => progress(before + bytes));
      sizes[film.number] = film.size;
      await tell();
      before += film.size;
    }
  } finally { database.close(); }
}

const pieceOf = (number, n) => `${number} ${n}`;

async function copy({ size, read: readSource }, database, keyOf, progress) {
  for (let at = 0; at < size; at += PIECE) {
    const piece = await readSource(at, Math.min(PIECE, size - at));
    await change(database, (store) => store.put(piece, keyOf(at / PIECE)));
    progress(Math.min(size, at + PIECE));
  }
}

// Promises the stored data file as GameData, or null if there is none. instead(n), if there is such a thing, promises
// the n-th piece when it can't be read here.
export async function storedGameData(instead = null) {
  const { get, close } = reader(DATA), size = await get('size');
  if (!size) { await close(); return null; }
  const stored = (n) => theOne(get(n));
  return new GameData(size, instead ? (n) => stored(n).catch(() => instead(n)) : stored).open();
}

// Promises the films that are stored, as cd.js finds them on the CD. But one can only read all of a film.
export async function storedFilms() {
  const { get, close } = reader(FILMS), sizes = Object.entries(await get(SIZES) || {});
  if (!sizes.length) await close();
  return sizes.map(([number, size]) => ({
    number: Number(number), size,
    async read() {
      const all = new Uint8Array(size);
      for (let at = 0; at < size; at += PIECE) all.set(await theOne(get(pieceOf(number, at / PIECE))), at);
      return all;
    },
  }));
}

// If one of the two can't be opened, the other one is cleared all the same.
export async function forgetGameData() {
  const done = await Promise.allSettled([DATA, FILMS].map(async (name) => {
    const database = await open(name);
    try { await change(database, (store) => store.clear()); } finally { database.close(); }
  }));
  for (const { reason } of done) if (reason) throw reason;
}

// Reads what is stored, for as long as the page is there. A phone can lose the connection to it, for example while the
// page is in the background. Whoever notices it first opens it again for all.
function reader(name) {
  let database = open(name);
  return {
    async get(key) {
      const before = database, ask = async () => read(await database, key);
      return ask().catch(() => { if (database === before) database = open(name); return ask(); });
    },
    async close() { (await database).close(); },
  };
}

async function theOne(promise) {
  const piece = await promise;
  if (!piece) throw new Error('A piece of what was stored is missing');
  return piece;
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

function read(database, key) {
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function change(database, what) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, 'readwrite');
    what(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve();
    transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error('Not stored'));
  });
}
