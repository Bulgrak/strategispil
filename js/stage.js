// Puts the game's picture together from the pictures in its data file: 640 by 480 pixels, as in 1996.

export const WIDTH = 640, HEIGHT = 480;

export class Stage {
  constructor(data) {
    this.data = data;
    this.pixels = new Uint32Array(WIDTH * HEIGHT);     // RGBA
    this.shown = null;
  }

  // Draws a background and on top of it the parts of a list, from back to front: { picture, x, y }, and from
  // and width where only some columns of the picture are wanted. A picture can also be something that draws itself
  // over what is there already, such as a magnifying glass; then it needs no place. Returns whether something is new.
  draw(background, list) {
    if (this.shown && this.background === background && same(this.shown, list)) return false;
    this.background = background;
    this.shown = list;
    this.pixels.set(this.whole(background));
    for (const part of list) if (part.picture.draw) part.picture.draw(this.pixels); else this.put(part);
    return true;
  }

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
    const { width: row, height, pixels, colors, ...own } = this.data.picture(picture), to = this.pixels;
    const x = putX + own.x, y = putY + own.y;
    const left = Math.max(0, -x), right = Math.min(width || row, WIDTH - x);
    const top = Math.max(0, -y), bottom = Math.min(height, HEIGHT - y);
    for (let line = top; line < bottom; line++) {
      let at = line * row + from + left, place = (y + line) * WIDTH + x + left;
      for (let i = left; i < right; i++, at++, place++) {
        const color = pixels[at];
        if (color !== 0) to[place] = colors[color];
      }
    }
  }
}

function same(one, other) {
  return one.length === other.length && one.every((part, i) => part.picture === other[i].picture
    && part.x === other[i].x && part.y === other[i].y && part.from === other[i].from);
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
