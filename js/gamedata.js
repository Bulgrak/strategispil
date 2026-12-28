// Reads TOUCAN.ELF, the file with all pictures, animations, sounds and tables of the game. docs/original.md describes
// the format (4.12). The file is kept in pieces, and only the ones a game needs are loaded.

import { NotTheGame } from './cd.js';
import { decodeWav, lengthOfWav } from './wav.js';

export const PIECE = 1 << 20;

const DIRECTORY_ENTRY = 20;
const LARGEST = 640 * 480;           // pixels. No picture has more

export class GameData {
  // piece(n) promises the n-th piece of the file as a Uint8Array.
  constructor(size, piece) {
    this.size = size;
    this.piece = piece;
    this.pieces = new Map();
    this.coming = new Map();       // promises that the pieces will be there which are being read just now
    this.entries = new Map();      // 'IMG 22000' -> { at, length }
    this.palettes = new Map();
    this.pictures = new Map();
    this.animations = new Map();
  }

  // source: { size, read(at, count) }, as findGameData returns it (cd.js).
  static from({ size, read }) {
    return new GameData(size, (n) => read(n * PIECE, Math.min(PIECE, size - n * PIECE))).open();
  }

  // Reads the directory.
  async open() {
    await this.load([{ at: 0, length: 28 }]);
    if (this.text(0, 4) !== 'ELF ') throw new Error('Not the game\'s data file');
    const head = this.view(0, 28), count = head.getUint32(16, true), start = head.getUint32(24, true);
    await this.load([{ at: start, length: count * DIRECTORY_ENTRY }]);
    const directory = this.view(start, count * DIRECTORY_ENTRY);
    for (let i = 0; i < count; i++) {
      const at = i * DIRECTORY_ENTRY, key = this.text(start + at, 4) + directory.getUint32(at + 4, true);
      this.entries.set(key, { at: directory.getUint32(at + 16, true), length: directory.getUint32(at + 12, true) });
    }
    return this;
  }

  has(type, number) { return this.entries.has(type + number); }

  // Whether the file is as long as its directory says.
  get isWhole() { return [...this.entries.values()].every(({ at, length }) => at + length <= this.size); }

  numbers(type) {
    return [...this.entries.keys()].filter((key) => key.startsWith(type)).map((key) => Number(key.slice(4)));
  }

  // Loads what the entries with these keys need. Unknown ones are left out.
  loadEntries(keys) { return this.load(keys.map((key) => this.entries.get(key)).filter(Boolean)); }

  async load(ranges) {
    const wanted = new Set();
    for (const { at, length } of ranges) {
      this.check(at, length);
      for (let n = Math.floor(at / PIECE); n * PIECE < at + length; n++) if (!this.pieces.has(n)) wanted.add(n);
    }
    await Promise.all([...wanted].map((n) => this.loadPiece(n)));
  }

  // Several games may ask for the same piece at the same time. It is only read once. If that fails, one can try again.
  loadPiece(n) {
    if (!this.coming.has(n)) {
      this.coming.set(n, this.piece(n).then((piece) => {
        if (piece.length !== Math.min(PIECE, this.size - n * PIECE)) throw new NotTheGame('incomplete');
        this.pieces.set(n, piece);
      }).finally(() => this.coming.delete(n)));
    }
    return this.coming.get(n);
  }

  // Nobody may ask for more than there is in the file. It could have been cut off.
  check(at, length) { if (at + length > this.size) throw new NotTheGame('incomplete'); }

  bytes(at, length) {
    this.check(at, length);
    const first = Math.floor(at / PIECE), start = at - first * PIECE;
    if (start + length <= PIECE) return this.pieces.get(first).subarray(start, start + length);
    const all = new Uint8Array(length);
    for (let done = 0; done < length;) {
      const n = Math.floor((at + done) / PIECE), from = at + done - n * PIECE;
      const some = this.pieces.get(n).subarray(from, from + length - done);
      all.set(some, done);
      done += some.length;
    }
    return all;
  }

  view(at, length) {
    const bytes = this.bytes(at, length);
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  }

  text(at, length) { return String.fromCharCode(...this.bytes(at, length)); }

  entry(type, number) {
    const entry = this.entries.get(type + number);
    if (!entry) throw new Error('The game\'s data file has no ' + type.trim() + ' ' + number);
    return entry;
  }

  // Returns { width, height, x, y, pixels, colors }: a byte per pixel, and what it means as RGBA. Pixels with the
  // number 0 are transparent, except in backgrounds. x, y: a few pictures of figures belong that far right of the
  // place where they are put, and below it.
  picture(number) {
    let picture = this.pictures.get(number);
    if (picture) return picture;
    const { at, length } = this.entry('IMG ', number), head = this.view(at, 68);
    const height = head.getUint16(36, true), width = head.getUint16(38, true), row = head.getUint16(46, true);
    // If the file is damaged, a picture could be so large that the page would need more memory than there is.
    if (width * height > LARGEST) throw new Error(`Picture ${number} is damaged: ${width} by ${height} pixels`);
    const packed = this.bytes(at + 68, length - 68), pixels = new Uint8Array(width * height);
    // Bytes from C0 up repeat the next one. Rows can be a little longer than the picture is wide.
    for (let from = 0, x = 0, y = 0; y < height && from < packed.length;) {
      let value = packed[from++], times = 1;
      if (value >= 0xC0) { times = value & 0x3F; value = packed[from++]; }
      for (; times > 0 && y < height; times--) {
        if (x < width) pixels[y * width + x] = value;
        if (++x === row) { x = 0; y++; }
      }
    }
    picture = {
      width, height, x: head.getInt16(40, true), y: head.getInt16(42, true), pixels,
      colors: this.colors(head.getUint32(48, true)),
    };
    this.pictures.set(number, picture);
    return picture;
  }

  colors(number) {
    let colors = this.palettes.get(number);
    if (!colors) {
      const bytes = this.bytes(this.entry('PAL ', number).at + 18, 768);
      colors = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        colors[i] = (0xFF000000 | bytes[i * 3 + 2] << 16 | bytes[i * 3 + 1] << 8 | bytes[i * 3]) >>> 0;
      }
      this.palettes.set(number, colors);
    }
    return colors;
  }

  // Returns the frames of an animation: { ms, cue, sound, parts }. parts are the pictures to draw, from
  // back to front: { picture, x, y }. At the cue, others may go on (see director.js). sound starts together
  // with the frame. (It can be in two places. What the second one means, in seven frames, isn't known.)
  animation(number) {
    let frames = this.animations.get(number);
    if (frames) return frames;
    const { at, length } = this.entry('ANIM', number), view = this.view(at, length);
    const head = (i) => view.getUint32(i * 4, true);
    const count = head(3), layers = head(4), times = 52 + head(6) + head(7), cels = times + head(5);
    frames = [];
    for (let i = 0; i < count; i++) {
      const time = times + i * 20, parts = [];
      for (let k = 0; k < layers; k++) {
        const cel = cels + i * head(8) + k * 16, picture = view.getUint32(cel, true);
        if (picture) {
          const x = view.getInt16(cel + 8, true), y = view.getInt16(cel + 6, true);
          parts.push({ picture, x, y, layer: view.getUint8(cel + 5) });
        }
      }
      parts.sort((a, b) => a.layer - b.layer);
      frames.push({
        ms: view.getUint32(time, true), cue: view.getUint32(time + 8, true) !== 0,
        sound: view.getUint32(time + 12, true) || view.getUint32(time + 16, true), parts,
      });
    }
    this.animations.set(number, frames);
    return frames;
  }

  // The keys of all pictures and sounds in an animation.
  usedBy(number) {
    const keys = [];
    for (const { sound, parts } of this.animation(number)) {
      if (sound) keys.push('IMA ' + sound);
      for (const { picture } of parts) keys.push('IMG ' + picture);
    }
    return keys;
  }

  // Returns { rate, samples } of a sound.
  sound(number) {
    const { at, length } = this.entry('IMA ', number);
    return decodeWav(this.bytes(at, length));
  }

  // How long a sound is, in ms.
  soundLength(number) {
    const { at, length } = this.entry('IMA ', number);
    return lengthOfWav(this.bytes(at, length));
  }

  // The numbers in one of the tables that say who does what when. They are the other way round (big-endian).
  table(type, number) {
    const { at, length } = this.entry(type, number), view = this.view(at, length), all = [];
    for (let i = 0; i + 4 <= length; i += 4) all.push(view.getInt32(i, false));
    return all;
  }

  // The same for a table that has in front how many records there are, all of the same size. If the file is damaged,
  // that number may be anything. So nobody goes on beyond the end of a table, here and in figure.js.
  records(type, number, size) {
    if (!this.has(type, number)) return [];
    const all = this.table(type, number), records = [];
    for (let i = 0, at = 1; i < all[0] && at + size <= all.length; i++, at += size) {
      records.push(all.slice(at, at + size));
    }
    return records;
  }
}
