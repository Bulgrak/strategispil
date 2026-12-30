// The menu of the original, where one chooses a game. To the page, it is like a game itself (see main.js).

// Everything is in the background already. picture: shows one thing twice, side by side: as usual, and lit, which is
// for the time that it is pressed. area: where one sees it.
const BACKGROUND = 6012;
const THINGS = {
  moelle: { picture: 6011, x: 70, y: 322, width: 185, area: [101, 337, 239, 439] },
  gomoku: { picture: 6010, x: 243, y: 321, width: 172, area: [278, 336, 400, 451] },
  kalaha: { picture: 6009, x: 384, y: 320, width: 206, area: [419, 336, 574, 430] },
  leave: { picture: 6007, x: 0, y: 424, width: 57, area: [8, 437, 43, 472] },
};
const NEAR = 15;             // how far beside one of them a click still counts; fingers aren't exact

const NEEDED = [BACKGROUND, ...Object.values(THINGS).map(({ picture }) => picture)];

// Loads what the menu needs.
export async function loadMenu(data) {
  await data.loadEntries(data.numbers('PAL ').map((number) => 'PAL ' + number));
  await data.loadEntries(NEEDED.map((number) => 'IMG ' + number));
}

export class Menu {
  // choose(name): opens a game. leave(): ends the program, as far as a page can.
  constructor({ choose, leave }) {
    Object.assign(this, { open: choose, end: leave });
    this.held = null;        // what is being pressed: { name, on }
    this.chosen = null;      // what will happen in a moment: the game that opens, or leave
  }

  get background() { return BACKGROUND; }

  parts() {
    const { held, chosen } = this, name = held && held.on ? held.name : chosen;
    if (!name) return [];
    const { picture, x, y, width } = THINGS[name];
    return [{ picture, x, y, from: width, width }];
  }

  // What is at a point of the picture, or null.
  at(x, y) {
    let found = null, least = NEAR;
    for (const [name, { area: [left, top, right, bottom] }] of Object.entries(THINGS)) {
      const away = Math.max(left - x, x - right, top - y, y - bottom);
      if (away <= least) { least = away; found = name; }
    }
    return found;
  }

  invites(x, y) { return !this.chosen && this.at(x, y) !== null; }

  press(x, y) {
    const name = this.chosen ? null : this.at(x, y);
    this.held = name && { name, on: true };
  }

  move(x, y) { if (this.held) this.held.on = this.at(x, y) === this.held.name; }

  release() {
    const { held } = this;
    this.held = null;
    if (held && held.on) this.choose(held.name);
  }

  cancel() { this.held = null; }

  choose(name) {
    this.chosen = name;
    if (name === 'leave') this.end(); else this.open(name);
  }

  // What a game can do besides. Nothing changes by itself here.
  get rest() { return Infinity; }
  begin() {}
  hover() {}
  tick() {}
  playByKey() {}
  closeByKey() {}
  close() {}
}
