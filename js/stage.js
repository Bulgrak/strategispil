// Puts the game's picture together from the pictures in its data file: 640 by 480 pixels, as in 1996.

export const WIDTH = 640, HEIGHT = 480;

export class Stage {
  constructor(data) {
    this.data = data;
    this.pixels = new Uint32Array(WIDTH * HEIGHT);     // RGBA
    this.shown = null;                 // the list that was drawn last, if all of it could be drawn
    this.rows = [0, HEIGHT];           // where something was new the last time: the first row, and the one after them
  }

  // Draws a background and on top of it the parts of a list, from back to front: { picture, x, y }, and from
  // and width where only some columns of the picture are wanted. A picture can also be one that isn't in the data file.
  // It looks like those then (see gamedata.js), but if its colors are null, its pixels are RGBA already. Or it is
  // something that draws itself over what is there, such as a magnifying glass, and needs no place. Returns whether
  // something is new. Only the rows in which that can be are drawn again.
  draw(background, list) {
    const { shown } = this;
    const [first, end] = shown && this.background === background ? this.changed(shown, list) : [0, HEIGHT];
    this.background = background;
    this.shown = null;                 // if something goes wrong now, everything is drawn the next time
    if (first < end) {
      this.rows = [first, end];
      this.pixels.set(this.whole(background).subarray(first * WIDTH, end * WIDTH), first * WIDTH);
      for (const part of list) if (part.picture.draw) part.picture.draw(this.pixels); else this.put(part);
    }
    this.shown = list;
    return first < end;
  }

  // The rows in which two lists can look different: those of all parts from the first difference to the last one. What
  // draws itself can look different everywhere.
  changed(one, other) {
    const most = Math.min(one.length, other.length);
    let before = 0, after = 0;         // how many are the same at the beginning, and at the end
    while (before < most && same(one[before], other[before])) before++;
    while (after < most - before && same(one[one.length - 1 - after], other[other.length - 1 - after])) after++;
    const parts = [one, other].flatMap((list) => list.slice(before, list.length - after));
    if (!parts.length) return [0, 0];
    if ([...one, ...other].some(({ picture }) => picture.draw)) return [0, HEIGHT];
    let first = HEIGHT, end = 0;
    for (const { picture, y } of parts) {
      const { height, y: down } = this.look(picture);
      first = Math.min(first, y + down);
      end = Math.max(end, y + down + height);
    }
    return [Math.max(0, first), Math.min(HEIGHT, end)];
  }

  look(picture) { return typeof picture === 'number' ? this.data.picture(picture) : picture; }

  // A background in full colour. Unlike in other pictures, nothing in it is transparent.
  whole(number) {
    if (this.kept !== number) {
      const { pixels, colors } = this.data.picture(number);
      this.kept = number;
      this.keptPixels = Uint32Array.from(pixels, (color) => colors[color]);
    }
    return this.keptPixels;
  }

  put({ picture, x: putX, y: putY, from = 0, width }) {
    const { width: row, height, pixels, colors, ...own } = this.look(picture), to = this.pixels;
    const x = putX + own.x, y = putY + own.y;
    const left = Math.max(0, -x), right = Math.min(width || row, WIDTH - x);
    const [first, end] = this.rows, top = Math.max(0, first - y), bottom = Math.min(height, end - y);
    for (let line = top; line < bottom; line++) {
      let at = line * row + from + left, place = (y + line) * WIDTH + x + left;
      for (let i = left; i < right; i++, at++, place++) {
        const color = pixels[at];
        if (color !== 0) to[place] = colors ? colors[color] : color;
      }
    }
  }
}

// Whether two parts look the same.
function same(one, other) {
  return one.picture === other.picture && one.x === other.x && one.y === other.y && one.from === other.from;
}

// The part that draws a picture with its middle at a point.
export function centred(data, picture, [x, y]) {
  const { width, height } = data.picture(picture);
  return { picture, x: Math.round(x) - (width >> 1), y: Math.round(y) - (height >> 1) };
}

// Whether a picture that is put at x, y has a visible pixel at the point.
export function covers(data, { picture, x, y }, pointX, pointY) {
  const { width, height, pixels, ...own } = data.picture(picture);
  const column = Math.floor(pointX - x - own.x), row = Math.floor(pointY - y - own.y);
  return column >= 0 && column < width && row >= 0 && row < height && pixels[row * width + column] !== 0;
}
