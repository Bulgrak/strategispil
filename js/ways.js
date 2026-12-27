// The ways that pieces and stones take over the board. A way is a list of parts { ms, at }, where at(share) is the
// place [x, y] after that share of the part, from 0 to 1.

// A part that starts and ends gently.
export function gently(ms, at) { return { ms, at: (share) => at(share * share * (3 - 2 * share)) }; }

// Straight from one place to another. speed: ms per pixel.
export function straight(from, to, speed) {
  return gently(speed * distance(from, to), (share) => between(from, to, share));
}

// Thrown: up, and down again. height: how far above the straight line it is in the middle.
export function thrown(from, to, height, speed) {
  return {
    ms: speed * distance(from, to),
    at(share) {
      const [x, y] = between(from, to, share);
      return [x, y - 4 * height * share * (1 - share)];
    },
  };
}

export function pause(place, ms) { return { ms, at: () => place }; }

export function lengthOf(way) { return way.reduce((sum, { ms }) => sum + ms, 0); }

// The place on a way after so many milliseconds.
export function placeOn(way, ms) {
  let left = Math.max(0, ms);
  for (const { ms: whole, at } of way) {
    if (left < whole) return at(left / whole);
    left -= whole;
  }
  return way[way.length - 1].at(1);
}

export function distance([x1, y1], [x2, y2]) { return Math.hypot(x2 - x1, y2 - y1); }

function between([x1, y1], [x2, y2], share) { return [x1 + (x2 - x1) * share, y1 + (y2 - y1) * share]; }
