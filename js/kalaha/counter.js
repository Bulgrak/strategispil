// The two displays in the lower corners. The tag opens and closes the one on the right. It shows how many stones are in
// the hole or store that somebody points to, with the mouse or a finger. At the end of a game, both displays are open,
// and show how many stones each player has got.

import { lengthOf } from '../ways.js';

export const TAG = { picture: 102601, x: 596, y: 446 };
export const RIGHT = 0, LEFT = 1;        // player 0's display, then player 1's
const SIDES = [
  { open: 23004, close: 23005, tens: 541, ones: 572 },
  { open: 23002, close: 23003, tens: 35, ones: 66 },
];
const DIGITS = 22180, DIGITS_Y = 428;    // the pictures of 0 to 9 follow each other

export const COUNTER_ANIMATIONS = SIDES.flatMap(({ open, close }) => [open, close]);

export class Counter {
  // count(place): how many stones are in a hole or a store.
  constructor({ data, clock }, count) {
    Object.assign(this, { data, clock, count });
    this.isWanted = false;               // whether somebody has opened the display on the right
    this.place = null;                   // what they point to, or null
    this.totals = null;                  // at the end of a game: what each player has got
    this.displays = SIDES.map(() => ({ isOpen: false, since: -Infinity }));
    this.layer = 0;                      // what the one on the right is in front of (see toFront in board.js)
  }

  // Whether the display on the right shows what somebody points to.
  get follows() { return this.isWanted && !this.totals; }

  // Whether the display on the right stands open. While it still opens, or closes already, it doesn't.
  get isOpen() { return this.displays[RIGHT].isOpen && !this.turns(RIGHT); }

  // Whether a display is just opening or closing.
  turns(side) { return this.clock.now - this.displays[side].since < lengthOf(this.framesOf(side)); }

  get isMoving() { return this.turns(RIGHT) || this.turns(LEFT); }

  // A click on the tag. It changes nothing at the end of a game.
  toggle() {
    if (this.totals) return;
    this.isWanted = !this.isWanted;
    this.turn(RIGHT, this.isWanted);
  }

  // The end of a game. The numbers can still change after that, while the stones are being counted.
  showTotals(totals) {
    this.totals = totals;
    for (const side of [RIGHT, LEFT]) this.turn(side, true);
  }

  // Another game begins, or the last move is taken back. The display on the left is gone at once.
  dropTotals() {
    this.totals = null;
    this.displays[LEFT] = { isOpen: false, since: -Infinity };
    this.turn(RIGHT, this.isWanted);
  }

  // Opens or closes a display. If it is still doing the opposite, it goes back from there.
  turn(side, isOpen) {
    const display = this.displays[side], { now } = this.clock;
    if (display.isOpen === isOpen) return;
    const left = Math.max(0, lengthOf(this.framesOf(side)) - (now - display.since));
    Object.assign(display, { isOpen, since: now - left });
  }

  framesOf(side) {
    const { open, close } = SIDES[side];
    return this.data.animation(this.displays[side].isOpen ? open : close);
  }

  // The number that a display shows when it is open, or null.
  numberOn(side) {
    if (this.totals) return this.totals[side];
    return side === RIGHT && this.place !== null ? this.count(this.place) : null;
  }

  partsOf(side) {
    const { isOpen, since } = this.displays[side], frames = this.framesOf(side), number = this.numberOn(side);
    let left = this.clock.now - since;
    const moving = frames.find(({ ms }) => (left -= ms) < 0);
    if (moving) return moving.parts;
    if (!isOpen) return side === RIGHT ? [TAG] : [];
    const digits = [], { tens, ones } = SIDES[side];
    if (number !== null) digits.push({ picture: DIGITS + number % 10, x: ones, y: DIGITS_Y });
    if (number > 9) digits.push({ picture: DIGITS + Math.floor(number / 10), x: tens, y: DIGITS_Y });
    return [...frames[frames.length - 1].parts, ...digits];
  }

  parts() { return [RIGHT, LEFT].flatMap((side) => this.partsOf(side)); }

  // Whether a click there is meant for the displays. near: how far beside them it still counts.
  covers(x, y, near = 0) {
    return this.parts().some((part) => {
      const { width, height } = this.data.picture(part.picture);
      return x >= part.x - near && x < part.x + width + near && y >= part.y - near && y < part.y + height + near;
    });
  }
}
