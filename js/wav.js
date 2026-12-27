// Unpacks the game's sounds: WAV files with IMA ADPCM, one channel, 4 bits a sample.

const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97,
  107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
  876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871,
  5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623,
  27086, 29794, 32767,
];
const CHANGES = [-1, -1, -1, -1, 2, 4, 6, 8];

// How long a sound is, in ms.
export function lengthOfWav(bytes) {
  const { rate, count } = readWav(bytes);
  return count / rate * 1000;
}

// The parts of the file: how many samples a second, how many bytes in a block, how many samples in all, and the data.
function readWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const name = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  let rate = 0, block = 0, count = Infinity, data = null;
  for (let at = 12; at + 8 <= bytes.length;) {
    const length = view.getUint32(at + 4, true), start = at + 8;
    switch (name(at)) {
      case 'fmt ':
        if (view.getUint16(start, true) !== 0x11) throw new Error('Not IMA ADPCM');
        rate = view.getUint32(start + 4, true);
        block = view.getUint16(start + 12, true);
        break;
      case 'fact': count = view.getUint32(start, true); break;
      case 'data': data = bytes.subarray(start, start + length); break;
    }
    at = start + length + (length & 1);
  }
  if (!data || !block) throw new Error('Not a sound');
  const blocks = Math.ceil(data.length / block);
  return { rate, block, count: Math.min(count, data.length * 2 - blocks * 7), data };     // 4 bytes make 1 sample
}

// Returns { rate, samples }, with samples from -1 to 1.
export function decodeWav(bytes) {
  const { rate, block, count, data } = readWav(bytes), samples = new Float32Array(count);
  let to = 0;
  for (let at = 0; at + 4 <= data.length; at += block) {
    let value = (data[at] | data[at + 1] << 8) << 16 >> 16, index = Math.min(data[at + 2], 88);
    if (to < samples.length) samples[to++] = value / 32768;
    for (let i = (at + 4) * 2; i < Math.min(at + block, data.length) * 2 && to < samples.length; i++) {
      const code = i & 1 ? data[i >> 1] >> 4 : data[i >> 1] & 15, step = STEPS[index];
      let change = step >> 3;
      if (code & 1) change += step >> 2;
      if (code & 2) change += step >> 1;
      if (code & 4) change += step;
      value = Math.max(-32768, Math.min(32767, code & 8 ? value - change : value + change));
      index = Math.max(0, Math.min(88, index + CHANGES[code & 7]));
      samples[to++] = value / 32768;
    }
  }
  return { rate, samples };
}
