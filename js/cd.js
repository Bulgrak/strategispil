// Finds the game's data file, DATA\TOUCAN.ELF, and the films in DATA\WINRES in what the player has chosen: an image of
// the CD, or the files themselves. An image is read where it is, piece by piece, so a phone needn't hold all of it in
// memory.

import { FILMS, readFilm } from './films.js';

const SECTOR = 2048;
const LARGEST = 32 * SECTOR;           // bytes. No folder of the CD has more than two sectors

// How an image stores a sector: its length, and where its data starts. The first is an .iso, the others
// are raw copies (.bin, .img, .mdf) with a header and error correction around the data. The setup program
// knows the same ones (setup\GameSource.cs).
const LAYOUTS = [[2048, 0], [2352, 16], [2352, 24], [2448, 16], [2448, 24]];

// The chosen file can't be used. reason: 'image' (it is no CD image), 'cd' (another CD) or 'incomplete'.
export class NotTheGame extends Error {
  constructor(reason) { super('Not the game: ' + reason); this.reason = reason; }
}

// file: a File or Blob. Promises { size, read(at, count), films }, where read promises bytes of the data file. films:
// those that are there, too, [{ number, size, read(at, count) }].
export async function findGameData(file) {
  if (text(await part(file, 0, 4)) === 'ELF ') return { ...whole(file), films: [] };
  const image = await openImage(file), folder = await image.folder('DATA');
  const place = folder && find(folder, 'TOUCAN.ELF');
  if (!place) throw new NotTheGame('cd');
  if (!image.has(place)) throw new NotTheGame('incomplete');
  // If only their folder is damaged, one can play all the same.
  const films = await filmsOn(image).catch((error) => { console.error(error); return []; });
  return { ...image.fileAt(place), films };
}

// For somebody who has the game already. files: an image of the CD, or the films themselves. Others may be among them,
// as in their folder on the CD. Promises the films, as above. There is at least one.
export async function findFilms(files) {
  const named = files.map((file) => ({ number: Number(/^(\d+)\b.*\.avi$/i.exec(file.name)?.[1]), ...whole(file) }))
    .filter(({ number }) => FILMS.includes(number));
  for (const film of named) if (!await canBeShown(film)) throw new NotTheGame('incomplete');
  const films = named.length ? named : await filmsOn(await openImage(largestOf(files)));
  if (!films.length) throw new NotTheGame('cd');
  return films;
}

// An image is larger than whatever somebody has chosen with it, such as the .cue file that belongs to a .bin.
export const largestOf = (files) => files.reduce((one, other) => (other.size > one.size ? other : one));

// An image that has been cut off may still have some of them, and so may one of a scratched CD.
async function filmsOn(image) {
  const folder = await image.folder('DATA', 'WINRES'), films = [];
  for (const number of folder ? FILMS : []) {
    const place = find(folder, number + '.AVI'), film = place && image.has(place) && { number, ...image.fileAt(place) };
    if (film && await canBeShown(film)) films.push(film);
  }
  return films;
}

// A film that is damaged is better noticed now, when the player has the CD at hand, than when somebody wants to see it.
async function canBeShown({ number, size, read }) {
  try { readFilm(number, await read(0, size)); return true; } catch (error) {
    console.error(`The film ${number}:`, error);
    return false;
  }
}

// A file that the player has chosen itself.
const whole = (file) => ({ size: file.size, read: (at, count) => part(file, at, count) });

async function openImage(file) {
  for (const [length, start] of LAYOUTS) {
    const image = new Image(file, length, start);
    image.volume = await image.read(16, 0, SECTOR);
    if (text(image.volume.subarray(1, 6)) === 'CD001') return image;
  }
  throw new NotTheGame('image');
}

class Image {
  constructor(file, length, start) { this.file = file; this.length = length; this.start = start; }

  // Promises the list of what is in a folder, or null if there is no such folder. In a damaged image, a folder may seem
  // to have gigabytes. What is in it comes first all the same.
  async folder(...path) {
    const list = ({ sector, size }) => this.read(sector, 0, Math.min(size, LARGEST));
    let place = folderEntry(this.volume, 156);                 // the root folder
    for (const name of path) {
      place = find(await list(place), name);
      if (!place) return null;
    }
    return list(place);
  }

  // Whether all of a file is in the image.
  has({ sector, size }) { return (sector + Math.ceil(size / SECTOR)) * this.length <= this.file.size; }

  fileAt({ sector, size }) { return { size, read: (at, count) => this.read(sector, at, count) }; }

  // Promises count bytes, starting at bytes after the beginning of a sector.
  async read(sector, at, count) {
    if (this.length === SECTOR) return part(this.file, sector * SECTOR + at, count);
    const first = Math.floor(at / SECTOR), sectors = Math.ceil((at + count) / SECTOR) - first;
    const raw = await part(this.file, (sector + first) * this.length, sectors * this.length);
    const data = new Uint8Array(sectors * SECTOR);
    for (let i = 0; i < sectors; i++) {
      const from = i * this.length + this.start;
      data.set(raw.subarray(from, from + SECTOR), i * SECTOR);
    }
    return data.subarray(at - first * SECTOR, at - first * SECTOR + count);
  }
}

async function part(file, at, count) {
  return new Uint8Array(await file.slice(at, at + count).arrayBuffer());
}

// An entry of an ISO 9660 folder: where a file or folder is, and how large.
function folderEntry(bytes, at) {
  const view = new DataView(bytes.buffer, bytes.byteOffset + at);
  return { sector: view.getUint32(2, true), size: view.getUint32(10, true) };
}

function find(folder, name) {
  for (let at = 0; at < folder.length;) {
    const length = folder[at];
    if (length === 0) { at = (Math.floor(at / SECTOR) + 1) * SECTOR; continue; }   // on to the next sector
    const own = text(folder.subarray(at + 33, at + 33 + folder[at + 32])).split(';')[0];
    if (own.toUpperCase() === name) return folderEntry(folder, at);
    at += length;
  }
  return null;
}

function text(bytes) { return String.fromCharCode(...bytes); }
