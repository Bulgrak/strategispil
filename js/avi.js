// Reads the films on the CD, which are AVI files. How their pictures and their sound are packed is another matter: see
// rle.js, cinepak.js and msadpcm.js.

const PACKINGS = ['\x01\0\0\0', 'cvid'], MS_ADPCM = 2;              // the ways of the pictures, and that of the sound
const LARGEST = 640 * 480;             // pixels. No film has more
const LONGEST = 600_000;               // ms. No film takes more than three minutes

// Returns { width, height, ms, packing, colors, frames, sound }. ms: how long one sees each picture. packing: how they
// are packed, '\x01\0\0\0' or 'cvid'. colors: what the numbers in them mean, as RGBA. frames: the packed pictures.
// sound: { format, rate, block, data }, or null if there is none. If the page can't show such a film, that comes out
// here.
export function readAvi(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), voice = [];
  const film = { width: 0, height: 0, ms: 0, packing: '', colors: null, frames: [], sound: null };
  let kind = '';                       // of what is being described: pictures or sound
  const readParts = (from, end) => {
    for (let at = from; at + 8 <= end;) {
      const name = nameAt(bytes, at), length = view.getUint32(at + 4, true), start = at + 8, next = start + length;
      if (next > end) throw new Error('A film is damaged');
      if (name === 'RIFF' || name === 'LIST') readParts(start + 4, next);
      else if (name === 'avih') film.ms = view.getUint32(start, true) / 1000;
      else if (name === 'strh') kind = nameAt(bytes, start);
      else if (name === 'strf' && kind === 'vids') describePictures(film, bytes, view, start, next);
      else if (name === 'strf' && kind === 'auds') film.sound = describeSound(view, start);
      else if (/^\d\dd[bc]$/.test(name)) film.frames.push(bytes.subarray(start, next));
      else if (/^\d\dwb$/.test(name)) voice.push(bytes.subarray(start, next));
      at = next + (length & 1);
    }
  };
  readParts(0, bytes.length);
  if (!film.frames.some(hasNews) || !film.ms || !film.colors) throw new Error('This is no film');
  if (film.frames.length * film.ms > LONGEST) throw new Error('A film is damaged');
  if (!PACKINGS.includes(film.packing) || (film.sound && film.sound.format !== MS_ADPCM)) {
    throw new Error('This kind of film isn\'t known');
  }
  if (film.sound) film.sound.data = join(voice);
  return film;
}

// A picture in which nothing is new has no bytes, or only two that say that it is over.
export const hasNews = (packed) => packed.length > 2;

function nameAt(bytes, at) { return String.fromCharCode(...bytes.subarray(at, at + 4)); }

function describePictures(film, bytes, view, start, end) {
  film.width = view.getInt32(start + 4, true);
  film.height = view.getInt32(start + 8, true);
  if (!(film.width > 0 && film.height > 0 && film.width * film.height <= LARGEST)) throw new Error('A film is damaged');
  film.packing = nameAt(bytes, start + 16);
  film.colors = new Uint32Array(256).fill(0xFF000000);
  for (let i = 0, at = start + view.getUint32(start, true); i < 256 && at + 4 <= end; i++, at += 4) {
    film.colors[i] = (0xFF000000 | bytes[at] << 16 | bytes[at + 1] << 8 | bytes[at + 2]) >>> 0;
  }
}

function describeSound(view, start) {
  if (view.getUint16(start + 2, true) !== 1) throw new Error('A film has more than one channel of sound');
  return {
    format: view.getUint16(start, true), rate: view.getUint32(start + 4, true), block: view.getUint16(start + 12, true),
    data: null,
  };
}

function join(parts) {
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return all;
}
