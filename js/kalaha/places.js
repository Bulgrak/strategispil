// Where in a hole or a store a stone comes to lie. (x, y) is the top left corner of its picture.

import { below } from '../chance.js';

const SPREAD = 20;             // how far from the middle of a hole the stones lie, at most
const CROWDED = 10;            // with more stones than this in a hole, they lie closer together

// In a hole the stones lie on a grid, so that they don't hide each other, but not quite exactly. grid: the size
// of its cells. there: the stones in the hole. Returns { x, y, cell }.
export function placeInHole([, , , , middleX, middleY], grid, there) {
  const [width, height] = there.length > CROWDED ? grid.map((size) => size >> 1) : grid;
  const taken = new Set(there.map(({ cell }) => cell));
  for (let tries = 1; ; tries++) {
    const angle = Math.random() * 2 * Math.PI, radius = Math.sqrt(Math.random()) * SPREAD;
    const column = cellOf(Math.cos(angle) * radius, width), row = cellOf(Math.sin(angle) * radius, height);
    const x = middleX + column * width, y = middleY + row * height, cell = x + ',' + y;
    if (tries > 20) return { x: x + (width >> 1), y: y + (height >> 1), cell };      // there is hardly any room left
    if (!taken.has(cell)) return { x: x - below(6) + below(3), y: y - below(6) + below(3), cell };
  }
}

// The nearest cell. It is one less, because the picture's corner is left of and above the stone's middle.
function cellOf(distance, size) {
  const whole = Math.trunc(distance), over = whole % size > size >> 1 ? 1 : 0;
  return Math.trunc(whole / size) + over - 1;
}

// In a store the stones lie along a line.
export function placeInStore([x1, y1, x2, y2]) {
  const up = below(y2 - y1 + 1), aside = below(9) * (below(2) ? 1 : -1);
  return { x: Math.round(x2 - up * (x2 - x1) / (y2 - y1)) + aside, y: y2 - up };
}
