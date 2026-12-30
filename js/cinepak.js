// The pictures of the interviews, which are packed as "Cinepak". A picture is made of squares of 4 by 4 pixels. Each of
// them is told by a number: which entry of a book of 256 it looks like, enlarged to twice its size; or by four numbers,
// one for each quarter, for entries of another book. An entry has 2 by 2 pixels. From one picture to the next, only
// some of the squares and some of the entries change.

const SIZE = 256, DOTS = 4;            // entries in a book, and pixels in an entry
const inRange = (value) => Math.max(0, Math.min(255, value));

export class Cinepak {
  constructor({ width, height }) {
    Object.assign(this, { width, height });
    this.pixels = new Uint32Array(width * height).fill(0xFF000000);       // RGBA, black at first
    this.books = [];                   // for each strip: { whole, quarters }
  }

  // Changes the pixels to the next picture. It comes in strips, which lie one below the other. A damaged one may say
  // that it has more of them than there is room for, and each takes memory for its books.
  unpack(packed) {
    const reader = new Reader(packed), ownBooks = (packed[0] & 1) !== 0;
    const count = Math.min(reader.short(8), Math.ceil(this.height / 4));
    for (let i = 0, at = 10, bottom = 0; i < count && at + 12 <= packed.length; i++) {
      const end = Math.min(packed.length, at + reader.length(at + 1)), left = reader.short(at + 6);
      let top = reader.short(at + 4), below = reader.short(at + 8);
      if (top === 0) { top = bottom; below += bottom; }              // counted from the strip before
      bottom = below;
      const books = this.books[i] ||= { whole: newBook(), quarters: newBook() };
      if (i > 0 && !ownBooks) for (const name of ['whole', 'quarters']) books[name].set(this.books[i - 1][name]);
      this.unpackStrip(packed, reader, at + 12, end, books, [left, top, reader.short(at + 10), below]);
      at = end;
    }
  }

  unpackStrip(packed, reader, from, end, books, area) {
    for (let at = from; at + 4 <= end;) {
      const what = packed[at], next = Math.min(end, at + reader.length(at + 1));
      reader.go(at + 4, next);
      // The bits of what: 1: only some of them are in there. 2: it is about the book of whole squares. 4: it has no
      // colours.
      if (what >= 0x20 && what <= 0x27) readBook(reader, what & 2 ? books.whole : books.quarters, what & 1, what & 4);
      else if (what >= 0x30 && what <= 0x32) this.readSquares(reader, books, area, what & 1, what & 2);
      at = Math.max(at + 4, next);
    }
  }

  // onlyWhole: whether there are no squares made of four entries.
  readSquares(reader, { whole, quarters }, [left, top, right, bottom], onlySome, onlyWhole) {
    for (let y = top; y < bottom; y += 4) {
      for (let x = left; x < right; x += 4) {
        if (reader.isOver) return;
        if (onlySome && !reader.bit()) continue;
        const inQuarters = !onlyWhole && reader.bit(), entry = inQuarters ? 0 : reader.byte() * DOTS;
        for (let quarter = 0; quarter < 4; quarter++) {
          const own = inQuarters ? reader.byte() * DOTS : 0;
          for (let dot = 0; dot < DOTS; dot++) {
            this.put(x + (quarter & 1) * 2 + (dot & 1), y + (quarter >> 1) * 2 + (dot >> 1),
              inQuarters ? quarters[own + dot] : whole[entry + quarter]);
          }
        }
      }
    }
  }

  put(x, y, color) { if (x < this.width && y < this.height) this.pixels[y * this.width + x] = color; }
}

const newBook = () => new Uint32Array(SIZE * DOTS).fill(0xFF000000);

// An entry has a byte for how bright each of its pixels is, and mostly two for the colour of them all.
function readBook(reader, book, onlySome, isGrey) {
  for (let entry = 0; entry < SIZE && !reader.isOver; entry++) {
    if (onlySome && !reader.bit()) continue;
    const lights = [reader.byte(), reader.byte(), reader.byte(), reader.byte()];
    const [u, v] = isGrey ? [0, 0] : [reader.byte() << 24 >> 24, reader.byte() << 24 >> 24];
    lights.forEach((light, dot) => {
      const red = inRange(light + 2 * v), green = inRange(light - Math.trunc(u / 2) - v), blue = inRange(light + 2 * u);
      book[entry * DOTS + dot] = (0xFF000000 | blue << 16 | green << 8 | red) >>> 0;
    });
  }
}

// All numbers have their largest part first. Between the bytes, there are groups of 32 bits that are asked for one by
// one.
class Reader {
  constructor(bytes) { Object.assign(this, { bytes, at: 0, end: 0, bits: 0, left: 0 }); }

  short(at) { return this.bytes[at] << 8 | this.bytes[at + 1]; }
  length(at) { return this.bytes[at] << 16 | this.short(at + 1); }

  // From now on, byte() and bit() read this part.
  go(from, end) { Object.assign(this, { at: from, end, left: 0 }); }

  get isOver() { return this.at >= this.end; }

  byte() { return this.at < this.end ? this.bytes[this.at++] : 0; }

  bit() {
    if (this.left === 0) {
      this.bits = this.byte() << 24 | this.byte() << 16 | this.byte() << 8 | this.byte();
      this.left = 32;
    }
    return (this.bits >>> --this.left & 1) === 1;
  }
}
