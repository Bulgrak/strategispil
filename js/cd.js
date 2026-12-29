// Finds the game's data file, DATA\TOUCAN.ELF, and the films in DATA\WINRES in what the player has chosen: an image of
// the CD, or the files themselves. An image is read where it is, piece by piece, so a phone needn't hold all of it in
// memory.

import { FILMS } from './films.js';

const SECTOR = 2048;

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
  return { ...image.fileAt(place), films: await filmsOn(image) };
}

// For somebody who has the game already. files: an image of the CD, or the films themselves. Others may be among them,
// as in their folder on the CD. Promises the films, as above. There is at least one.
export async function findFilms(files) {
  const named = files.map((file) => ({ file, number: Number(/^(\d+)\b.*\.avi$/i.exec(file.name)?.[1]) }))
    .filter(({ number }) => FILMS.includes(number));
  for (const { file } of named) if (!await isFilm(file)) throw new NotTheGame('incomplete');
  const films = named.length ? named.map(({ file, number }) => ({ number, ...whole(file) }))
    : await filmsOn(await openImage(files[0]));
  if (!films.length) throw new NotTheGame('cd');
  return films;
}

// An image that has been cut off may still have some of them.
async function filmsOn(image) {
  const folder = await image.folder('DATA', 'WINRES');
  if (!folder) return [];
  return FILMS.map((number) => ({ number, place: find(folder, number + '.AVI') }))
    .filter(({ place }) => place && image.has(place))
    .map(({ number, place }) => ({ number, ...image.fileAt(place) }));
}

// Whether all of a film is there.
async function isFilm(file) {
  const head = await part(file, 0, 12);
  if (text(head.subarray(0, 4)) !== 'RIFF' || text(head.subarray(8)) !== 'AVI ') return false;
  return new DataView(head.buffer).getUint32(4, true) + 8 <= file.size;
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

  // Promises the list of what is in a folder, or null if there is no such folder.
  async folder(...path) {
    let place = folderEntry(this.volume, 156);                 // the root folder
    for (const name of path) {
      place = find(await this.read(place.sector, 0, place.size), name);
      if (!place) return null;
    }
    return this.read(place.sector, 0, place.size);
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
