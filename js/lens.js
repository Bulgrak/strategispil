// A magnifying glass, for places that are too close together for a finger.

import { HEIGHT, WIDTH } from './stage.js';

export const ZOOM = 3;                 // how much larger it shows things
const RADIUS = 96;                     // how large it is, a multiple of that
const APART = 40;                      // between the finger and the glass
// When a finger gets it: after so many ms, if the next thing that it could mean is so near; or after a quick tap, if
// that is hardly farther away than the nearest one. Both depend on how far off a finger may be (slack).
export const STAY = 300, CROWDED = 2.5, UNSURE = 0.7;
const RINGS = [[4, 0xFF2A4A6A], [1.5, 0xFF7FC4E8]];      // around it: how wide, and the colour (0xAABBGGRR)

export class Lens {
  // Shows what is around this point of the picture. It is above the finger, or beside it if there is no room.
  constructor([x, y]) {
    const above = y - APART - RADIUS, aside = x < WIDTH / 2 ? APART + RADIUS : -APART - RADIUS, fits = above >= RADIUS;
    const inside = (at, size) => Math.round(Math.max(RADIUS, Math.min(size - RADIUS, at)));
    this.from = [Math.round(x), Math.round(y)];
    this.middle = [inside(fits ? x : x + aside, WIDTH), inside(fits ? above : y, HEIGHT)];
  }

  covers([x, y]) { return Math.hypot(x - this.middle[0], y - this.middle[1]) <= RADIUS; }

  // The point of the picture that one sees at a point of the glass.
  through([x, y]) {
    const { from, middle } = this;
    return [from[0] + (x - middle[0]) / ZOOM, from[1] + (y - middle[1]) / ZOOM];
  }

  // Whether one sees a point of the picture in it.
  shows([x, y]) { return Math.hypot(x - this.from[0], y - this.from[1]) * ZOOM < RADIUS; }

  // Draws it into the finished picture, see stage.js.
  draw(pixels) {
    const { from: [fromX, fromY], middle: [middleX, middleY] } = this, wide = RADIUS / ZOOM, size = 2 * wide + 1;
    const seen = new Uint32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = fromX - wide + x, py = fromY - wide + y;
        seen[y * size + x] = px >= 0 && py >= 0 && px < WIDTH && py < HEIGHT ? pixels[py * WIDTH + px] : 0xFF000000;
      }
    }
    for (let y = 1 - RADIUS; y < RADIUS; y++) {
      for (let x = 1 - RADIUS; x < RADIUS; x++) {
        const edge = RADIUS - Math.hypot(x, y);
        if (edge < 0) continue;
        let color = seen[(Math.floor(y / ZOOM + 0.5) + wide) * size + Math.floor(x / ZOOM + 0.5) + wide];
        for (const [width, ring] of RINGS) if (edge < width) color = ring;
        pixels[(middleY + y) * WIDTH + middleX + x] = color;
      }
    }
  }
}
