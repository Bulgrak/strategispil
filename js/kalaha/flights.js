// The ways the stones take through the air (see ways.js), as in the game from 1996. Player 0's stones start downwards
// from their holes and go round the board on the right, player 1's upwards and on the left.

import { below } from '../chance.js';
import { gently, pause, straight } from '../ways.js';
import { STORES, isStore, ownerOf } from './rules.js';

const SPEED = 3;                       // ms per pixel
const REST = 40;                       // ms before each part of a way, and until a stone that has arrived lies there
const LIFT = 50;                       // how far the stones leave the holes
const RIGHT = 550, LEFT = 140;         // where they start to turn
const HOLES = 6, ROUND = 13;           // holes on a side, and places on the way round (without the other's store)
const DEGREE = Math.PI / 180;

class Way {
  constructor(start) { this.parts = []; this.place = start; }

  add(part) {
    this.parts.push(pause(this.place, REST), part);
    this.place = part.at(1);
    return this;
  }

  to(x, y) { return this.add(straight(this.place, [x, y], SPEED)); }

  wait(ms) { return this.add(pause(this.place, ms)); }

  // Half a circle to another place, or only the part of it between two angles. 0 is below its middle, 90 degrees are
  // right of it, 180 above. It takes as long as the straight way to that place.
  around([x, y], from = null, to = null) {
    const [x1, y1] = this.place, middle = [(x1 + x) / 2, (y1 + y) / 2], across = Math.hypot(x - x1, y - y1);
    const start = from === null ? Math.atan2(x1 - x, y1 - y) : from, end = to === null ? start + Math.PI : to;
    return this.add(gently(SPEED * across, (share) => {
      const angle = start + (end - start) * share;
      return [middle[0] + across / 2 * Math.sin(angle), middle[1] + across / 2 * Math.cos(angle)];
    }));
  }

  // Round the end of the board to the other side. right: whether round the right end.
  turn(right) {
    const [, y] = this.place, across = 170 + below(35);
    this.to(right ? RIGHT : LEFT, y);
    return this.around([(right ? RIGHT : LEFT) - 50, right ? y - across : y + across]);
  }

  // Round a smaller part of a circle into the player's store. That doesn't begin exactly where the stone is then.
  toStore(player, [x, y]) {
    this.to(player === 0 ? RIGHT : LEFT, this.place[1]);
    if (player === 0) this.around([RIGHT - 50, y - LIFT], DEGREE * 15, DEGREE * 90);
    else this.around([LEFT - 50, y + LIFT], DEGREE * 165, DEGREE * 270);
    return this.to(x, y);
  }

  get whole() { return [...this.parts, pause(this.place, REST)]; }
}

// The way of the k-th stone (from 1) of a hole. column: the hole's place on its side, from 0. target: where the
// stone is to lie.
export function sowing(player, column, k, [x, y], target) {
  const lift = player === 0 ? LIFT : -LIFT, right = player === 0, way = new Way([x, y]).to(x, y + lift);
  const distance = column + k, place = distance % ROUND;
  for (let round = Math.floor(distance / ROUND); round > 0; round--) way.turn(right).turn(!right);
  if (place === HOLES) return way.toStore(player, target).whole;
  if (place > HOLES) way.turn(right).to(target[0], target[1] - lift);
  else way.to(target[0], target[1] + lift);
  return way.to(...target).whole;
}

// From a hole to the player's store: stones that are captured, or left at the end.
export function toStore(player, hole, [x, y], target) {
  return new Way([x, y]).to(x, y + (ownerOf(hole) === 0 ? LIFT : -LIFT)).toStore(player, target).whole;
}

// At the end of a game: the stone rises, waits there, and falls back.
export function upAndDown([x, y], ms) { return new Way([x, y]).to(x, y - LIFT).wait(ms).to(x, y).whole; }

// For experts: the stone appears a little way outside of its target, waits there and goes straight in. from: where it
// lies until then, or null if it is in the air. Then it only has to land first. target: the hole or the store.
export function slide(from, [x, y], target, ms = 0) {
  const [aside, down] = target === STORES[0] ? [10, -70] : target === STORES[1] ? [-10, -70]
    : [0, ownerOf(target) === 0 ? LIFT : -LIFT];
  const outside = [x + aside, y + down], before = from ? [pause(from, REST)] : [];
  return [...before, pause(outside, ms), straight(outside, [x, y], SPEED), pause([x, y], REST)];
}

// The way of a stone that doesn't fly alone: when a move is taken back or made again, and before a game. side: the
// place that says where it goes first: down for the holes of player 0, up for the others and the stores.
export function across([x1, y1], [x2, y2], side) {
  const lift = !isStore(side) && ownerOf(side) === 0 ? LIFT : -LIFT;
  return new Way([x1, y1]).to(x1, y1 + lift).to(x2, y2 + lift).to(x2, y2).whole;
}
