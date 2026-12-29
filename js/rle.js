// The pictures of the long films: a byte per pixel, packed as "8-bit RLE". Each picture only tells what is new in it.

export class Rle {
  // colors: what the bytes mean, as RGBA.
  constructor({ width, height, colors }) {
    Object.assign(this, { width, height, colors });
    this.pixels = new Uint32Array(width * height).fill(0xFF000000);       // RGBA, black at first
  }

  // Changes the pixels to the next picture. The rows come from the bottom.
  unpack(packed) {
    const { width, height, colors, pixels } = this;
    let x = 0, y = height - 1;
    const put = (value) => { if (x < width && y >= 0) pixels[y * width + x] = colors[value]; x++; };
    for (let at = 0; at + 1 < packed.length;) {
      const times = packed[at++], value = packed[at++];
      if (times > 0) {
        for (let i = 0; i < times; i++) put(value);
      } else if (value === 0) {                                  // the next row
        x = 0;
        y--;
      } else if (value === 1) {                                  // the end
        return;
      } else if (value === 2) {                                  // so far to the right and up, all is as it was
        x += packed[at++];
        y -= packed[at++];
      } else {                                                   // so many bytes as they are, always an even number
        for (let i = 0; i < value; i++) put(packed[at + i]);
        at += value + (value & 1);
      }
    }
  }
}
