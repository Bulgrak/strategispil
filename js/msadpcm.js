// Unpacks the sound of the films: Microsoft's ADPCM, one channel, 4 bits a sample. (The other sounds of the game are
// packed in another way, see wav.js.)

// What the next sample would be, going by the last two: so many 256ths of the last one, and of the one before.
const GUESSES = [[256, 0], [512, -256], [0, 0], [192, 64], [240, 0], [460, -208], [392, -232]];
// How much larger or smaller the steps get after each of the 16 numbers, in 256ths.
const CHANGES = [230, 230, 230, 230, 307, 409, 512, 614, 768, 614, 512, 409, 307, 230, 230, 230];
const HEAD = 7;                        // bytes at the beginning of a block, with its first two samples

// block: how many bytes belong together. Returns samples from -1 to 1.
export function decodeMsAdpcm({ block, data }) {
  if (block <= HEAD) throw new Error('A sound is damaged');
  const samples = new Float32Array(Math.floor(data.length / block) * (2 + (block - HEAD) * 2));
  const view = new DataView(data.buffer, data.byteOffset, data.length);
  let to = 0;
  for (let at = 0; at + block <= data.length; at += block) {
    const [ofLast, ofBefore] = GUESSES[Math.min(data[at], GUESSES.length - 1)];
    let step = view.getInt16(at + 1, true), last = view.getInt16(at + 3, true), before = view.getInt16(at + 5, true);
    samples[to++] = before / 32768;
    samples[to++] = last / 32768;
    for (let i = (at + HEAD) * 2; i < (at + block) * 2; i++) {
      const code = i & 1 ? data[i >> 1] & 15 : data[i >> 1] >> 4, off = code & 8 ? code - 16 : code;
      const guess = (last * ofLast + before * ofBefore) >> 8;
      before = last;
      last = Math.max(-32768, Math.min(32767, guess + off * step));
      step = Math.max(16, CHANGES[code] * step >> 8);
      samples[to++] = last / 32768;
    }
  }
  return samples;
}
