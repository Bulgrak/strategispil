// The two displays in the lower corners, which show how many stones are in the stores. The tag in the right corner
// opens and closes them.

export const TAG = { picture: 102601, x: 596, y: 446 };
const SIDES = [                          // player 0's display, then player 1's
  { open: 23004, close: 23005, tens: 541, ones: 572 },
  { open: 23002, close: 23003, tens: 35, ones: 66 },
];
const DIGITS = 22180, DIGITS_Y = 428;    // the pictures of 0 to 9 follow each other
const SOUND = 22030;

export const COUNTER_ANIMATIONS = SIDES.flatMap(({ open, close }) => [open, close]);

export class Counter {
  constructor({ data, clock, sound }) {
    Object.assign(this, { data, clock, sound, isOpen: false, since: -Infinity, numbers: [0, 0] });
  }

  show(numbers) { this.numbers = [...numbers]; }

  open() { if (!this.isOpen) { this.turn(true); this.sound.play(SOUND); } }

  toggle() { if (this.isOpen) this.turn(false); else this.open(); }

  turn(isOpen) { this.isOpen = isOpen; this.since = this.clock.now; }

  parts() {
    return SIDES.flatMap(({ open, close, tens, ones }, player) => {
      const frames = this.data.animation(this.isOpen ? open : close);
      let left = this.clock.now - this.since;
      const moving = frames.find(({ ms }) => (left -= ms) < 0);
      if (moving) return moving.parts;
      if (!this.isOpen) return player === 0 ? [TAG] : [];
      const number = this.numbers[player], digits = [{ picture: DIGITS + number % 10, x: ones, y: DIGITS_Y }];
      if (number > 9) digits.push({ picture: DIGITS + Math.floor(number / 10), x: tens, y: DIGITS_Y });
      return [...frames[frames.length - 1].parts, ...digits];
    });
  }

  // Whether a click there is meant for the displays.
  covers(x, y) {
    return this.parts().some((part) => {
      const { width, height } = this.data.picture(part.picture);
      return x >= part.x && x < part.x + width && y >= part.y && y < part.y + height;
    });
  }
}
