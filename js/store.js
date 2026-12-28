// Keeps the game's data file on the device, so that the player has to choose the CD only once. It is stored
// in pieces in the browser's own database (IndexedDB), and never sent anywhere.

import { GameData, PIECE } from './gamedata.js';

const DATABASE = 'strategispil', STORE = 'cd';

// Copies the data file from the CD. source: what findGameData returned. progress is told how much is done, 0 to 1.
export async function keepGameData(source, progress) {
  const database = await open();
  try {
    await change(database, (store) => store.clear());
    for (let at = 0; at < source.size; at += PIECE) {
      const piece = await source.read(at, Math.min(PIECE, source.size - at));
      await change(database, (store) => store.put(piece, at / PIECE));
      progress(Math.min(1, (at + PIECE) / source.size));
    }
    // The size comes last: without it, whatever a copy that was interrupted has left doesn't count.
    await change(database, (store) => store.put(source.size, 'size'));
  } finally { database.close(); }
  // Asks the browser not to clear it away when space runs short. It may refuse; the player can add the CD again.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Promises the stored data file as GameData, or null if there is none. instead(n), if there is such a thing, promises
// the n-th piece when it can't be read here.
export async function storedGameData(instead = null) {
  let database = open();
  // A phone can lose the connection to it, for example while the page is in the background. Whoever notices it first
  // opens it again for all.
  const get = async (key) => {
    const before = database, ask = async () => read(await database, key);
    return ask().catch(() => { if (database === before) database = open(); return ask(); });
  };
  const size = await get('size');
  if (!size) { (await database).close(); return null; }
  const stored = async (n) => {
    const piece = await get(n);
    if (!piece) throw new Error('A piece of the game\'s data is missing');
    return piece;
  };
  return new GameData(size, instead ? (n) => stored(n).catch(() => instead(n)) : stored).open();
}

export async function forgetGameData() {
  const database = await open();
  try { await change(database, (store) => store.clear()); } finally { database.close(); }
}

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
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
