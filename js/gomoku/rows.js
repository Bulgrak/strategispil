// The rows of stones on the board. The comments and hints of the teacher are about them (teacher.js). All of it is
// found in the same order as in the program from 1996.

import { ROW, columnOf, placeAt, rowOf } from './rules.js';

// All lines of a board, each as { places, diagonal }. The two long diagonals are there twice, as in the original.
const boards = new Map();
function linesOf(size) {
  if (boards.has(size)) return boards.get(size);
  const all = [...Array(size).keys()], lines = [];
  const add = (column, row, across, down) => {
    const places = [];
    for (let place; (place = placeAt(size, column, row)) !== null; column += across, row += down) places.push(place);
    lines.push({ places, diagonal: across !== 0 && down !== 0 });
  };
  for (const column of all) add(column, 0, 0, 1);
  for (const row of [...all].reverse()) add(0, row, 1, 1);
  for (const column of all) add(column, 0, 1, 1);
  for (const row of all) add(0, row, 1, 0);
  for (const row of all) add(0, row, 1, -1);
  for (const column of all) add(column, size - 1, 1, -1);
  boards.set(size, lines);
  return lines;
}

// Stones of one player side by side, or a single one.
class Row {
  constructor(position, player, { places, diagonal }, first, last) {
    Object.assign(this, { all: position.places, player, line: places, first, last, diagonal });
    this.stones = places.slice(first, last + 1).slice(0, ROW);
    // Whether something is in the way at the start and at the end. Where there is no room for five, both ends count.
    const room = this.roomFrom(first, -1) + this.roomFrom(last, 1) + this.stones.length;
    this.closed = room < ROW ? [true, true] : [this.fits('x', ''), this.fits('', 'x')];
  }

  get length() { return this.stones.length; }

  roomFrom(at, step) {
    let count = 0;
    while (this.isFree(this.line[at + step * (count + 1)], true)) count++;
    return count;
  }

  isFree(place, orOwn = false) {
    return place !== undefined && (this.all[place] === null || (orOwn && this.all[place] === this.player));
  }

  // A place on the line of the row: -1 is the one before it, 1 the one behind it, and so on. undefined: off the board.
  at(steps) { return this.line[steps < 0 ? this.first + steps : this.last + steps]; }

  // Whether it looks like this before and behind the row: '-' a free place, 'o' a stone of the same player, 'x'
  // neither.
  fits(before, behind) {
    const is = (sign, place) => (sign === '-' ? this.isFree(place)
      : sign === 'x' ? !this.isFree(place, true) : place !== undefined && this.all[place] === this.player);
    return [...behind].every((sign, i) => is(sign, this.at(i + 1)))
      && [...before].reverse().every((sign, i) => is(sign, this.at(-i - 1)));
  }

  // Whether both ends are open, or one of them is.
  get open() { return !this.closed[0] && !this.closed[1]; }
  get half() { return this.closed[0] !== this.closed[1]; }

  // The places beside an open end, if there is another free one behind them: a stone there makes a longer open row.
  get beside() {
    return [-1, 1].filter((side, i) => !this.closed[i] && this.isFree(this.at(2 * side))).map((side) => this.at(side));
  }

  // All free places before and behind the row, up to the next stone.
  get around() {
    return [-1, 1].flatMap((side) => {
      const found = [];
      for (let i = side; this.isFree(this.at(i)); i += side) found.push(this.at(i));
      return found;
    });
  }
}

// All rows of a player.
export function rowsOf(position, player) {
  const { places } = position;
  return linesOf(position.size).flatMap((line) => line.places.flatMap((place, first) => {
    const { places: on } = line;
    if (places[place] !== player || (first > 0 && places[on[first - 1]] === player)) return [];
    let last = first;
    while (last + 1 < on.length && places[on[last + 1]] === player) last++;
    return [new Row(position, player, line, first, last)];
  }));
}

const AROUND = [[0, 1], [0, -1], [-1, 1], [1, -1], [-1, 0], [1, 0], [1, 1], [-1, -1]];

// From a place in one direction: the places on that way, without the first.
function* way(size, place, [across, down]) {
  let column = columnOf(size, place), row = rowOf(size, place);
  for (;;) {
    const next = placeAt(size, column += across, row += down);
    if (next === null) return;
    yield next;
  }
}

// The rows of a player that begin right beside a place.
export function rowsBeside(position, player, place) {
  const rows = rowsOf(position, player);
  return AROUND.flatMap((direction) => {
    const [next] = way(position.size, place, direction);
    return rows.filter(({ line, stones }) => stones.includes(next) && line.includes(place)).slice(0, 1);
  });
}

// Whether a stone in this place is in the way of the other player: he has a stone not far from it, on a line where he
// would have room for five without it.
export function hinders({ size, places }, place, other) {
  const room = (at) => at === place || places[at] === null || places[at] === other;
  return AROUND.some((direction) => {
    const there = [...way(size, place, direction)], first = there.findIndex((at) => places[at] !== null);
    if (first < 0 || first >= ROW - 1 || places[there[first]] !== other) return false;
    let last = first;
    while (last + 1 < there.length && places[there[last + 1]] === other) last++;
    const back = [...there.slice(0, last + 1).reverse(), place, ...way(size, place, direction.map((step) => -step))];
    return back.slice(0, ROW).filter(room).length === ROW;
  });
}

// Whether a stone in this place would add to one of the player's beside it, with room for five there.
export function adds({ size, places }, place, player) {
  return AROUND.some((direction) => {
    const there = [...way(size, place, direction)].slice(0, ROW);
    return there.length === ROW && places[there[0]] === player
      && there.every((at) => places[at] === null || places[at] === player);
  });
}

// How far the nearest other stone of the player is: 1 is right beside it.
export function distance({ size, places }, place, player) {
  return Math.min(...places.flatMap((who, at) => (who !== player || at === place ? [] : [Math.max(
    Math.abs(columnOf(size, at) - columnOf(size, place)), Math.abs(rowOf(size, at) - rowOf(size, place)))])));
}
