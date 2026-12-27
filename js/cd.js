// Finds the game's data file, DATA\TOUCAN.ELF, in what the player has chosen: an image of the CD, or the
// file itself. An image is read where it is, piece by piece, so a phone needn't hold all of it in memory.

const SECTOR = 2048;

// How an image stores a sector: its length, and where its data starts. The first is an .iso, the others
// are raw copies (.bin, .img, .mdf) with a header and error correction around the data. The setup program
// knows the same ones (setup\GameSource.cs).
const LAYOUTS = [[2048, 0], [2352, 16], [2352, 24], [2448, 16], [2448, 24]];

// The chosen file can't be used. reason: 'image' (it is no CD image), 'cd' (another CD) or 'incomplete'.
export class NotTheGame extends Error {
  constructor(reason) { super('Not the game: ' + reason); this.reason = reason; }
}

// file: a File or Blob. Promises { size, read(at, count) }, where read promises bytes of the data file.
export async function findGameData(file) {
  if (text(await part(file, 0, 4)) === 'ELF ') {
    return { size: file.size, read: (at, count) => part(file, at, count) };
  }
  for (const [length, start] of LAYOUTS) {
    const image = new Image(file, length, start);
    const volume = await image.read(16, 0, SECTOR);
    if (text(volume.subarray(1, 6)) !== 'CD001') continue;
    let place = folderEntry(volume, 156);       // the root folder
    for (const name of ['DATA', 'TOUCAN.ELF']) {
      place = place && find(await image.read(place.sector, 0, place.size), name);
    }
    if (!place) throw new NotTheGame('cd');
    if ((place.sector + Math.ceil(place.size / SECTOR)) * length > file.size) throw new NotTheGame('incomplete');
    return { size: place.size, read: (at, count) => image.read(place.sector, at, count) };
  }
  throw new NotTheGame('image');
}

class Image {
  constructor(file, length, start) { this.file = file; this.length = length; this.start = start; }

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
