// The teacher: comments on moves, and shows the child what it could do. When she does so, and what she shows, is as in
// the game from 1996. The tables in its data say which hints come at which level, and how often: see ../hints.js.

import { CHILD, OPPONENT } from '../game.js';
import { Hints } from '../hints.js';
import { stones } from './rules.js';
import { adds, distance, hinders, rowsBeside, rowsOf } from './rows.js';

const HINTS = 30200;                   // the table for level 1 has the next number, and so on

// The conditions below look at the position, now, and at the place of the last stone. They return something false, or
// the places to show: the first ones, and others that come later.

const show = (first, second = []) => ({ first: [...new Set(first)], second });
const showRow = (row) => row && show(row.stones);

// The rows of so many stones that a player has just made.
const made = (player, length, { now, place }) => (
  rowsOf(now, player).filter((row) => row.length === length && row.stones.includes(place)));

// After a move of the child.
const AFTER = {
  // It has made an open row of three; of four.
  200020: (what) => showRow(made(CHILD, 3, what).find((row) => row.open)),
  200021: (what) => showRow(made(CHILD, 4, what).find((row) => row.open)),
  // It has closed one end of a row of three of the opponent's; both ends of a row of four.
  200022: ({ now, place }) => {
    const row = rowsBeside(now, OPPONENT, place).find(({ length }) => length === 3);
    return row && row.half && showRow(row);
  },
  200023: ({ now, place }) => showRow(rowsBeside(now, OPPONENT, place).find(({ length, closed }) => (
    length === 4 && closed[0] && closed[1]))),
  // Its stone is far from all others of its own, and hinders nobody.
  200024: ({ now, place }) => stones(now, CHILD) > 1 && distance(now, place, CHILD) > 2
    && !hinders(now, place, OPPONENT) && show([place]),
  // Never comes, as its condition can't be true. It is here because the program may begin with it, see hints.js.
  200025: () => null,
};

// Before a move of the child: what the opponent has done.
const OPPONENT_HAS = {
  // He has made an open row of three, across or down; the same diagonally.
  200006: (what) => showRow(made(OPPONENT, 3, what).find((row) => row.open && !row.diagonal)),
  200009: (what) => showRow(made(OPPONENT, 3, what).find((row) => row.open && row.diagonal)),
  // He has made a row of four that is still open at one end.
  200007: (what) => showRow(made(OPPONENT, 4, what).find((row) => row.half)),
  // He has three stones that only lack the one between them, open on both sides.
  200008: ({ now, place }) => {
    const rows = rowsOf(now, OPPONENT).filter((row) => row.stones.includes(place));
    for (const [length, beyond, sides] of [[2, 'o', [1, -1]], [1, 'oo', [-1, 1]]]) {
      for (const row of rows.filter((one) => one.length === length)) {
        const more = `-${beyond}-`, side = sides.find((one) => (one > 0 ? row.fits('-', more) : row.fits(more, '-')));
        if (side) return show([...row.stones, ...[...beyond].map((_, i) => row.at(side * (i + 2)))], [row.at(side)]);
      }
    }
    return null;
  },
  // He has made a row of three with only one free place on each side; one that is closed at one end, and only has one
  // free place at the other; a row of two like that, with one or two free places.
  200010: (what) => showRow(made(OPPONENT, 3, what).find((row) => row.fits('x-', '-x'))),
  200011: (what) => {
    const row = made(OPPONENT, 3, what).find((one) => one.fits('x', '-x') || one.fits('x-', 'x'));
    return row && show([...row.stones, ...row.around]);
  },
  200012: (what) => showRow(made(OPPONENT, 2, what).find((row) => (
    [['x', '-x'], ['x', '--x'], ['x-', 'x'], ['x--', 'x']].some(([before, behind]) => row.fits(before, behind))))),
  // He could win, but only in one place.
  200013: ({ now }) => {
    const rows = rowsOf(now, OPPONENT), found = [];
    for (const row of rows.filter(({ length }) => length === 4)) {
      if (row.fits('-', 'x') || row.fits('x', '-')) found.push(row.stones);
    }
    for (const [length, beyond] of [[3, 'o'], [2, 'oo']]) {
      for (const row of rows.filter((one) => one.length === length)) {
        const side = row.fits(`${beyond}-`, '') ? -1 : row.fits('', `-${beyond}`) ? 1 : 0;
        if (side) found.push([...row.stones, ...[...beyond].map((_, i) => row.at(side * (i + 2)))]);
      }
    }
    return found.length === 1 && show(found[0]);
  },
};

// Before a move of the child: what it could do.
const COULD = {
  // Make an open row of three.
  200014: ({ now }) => {
    const row = rowsOf(now, CHILD).find(({ length, open, beside }) => length === 2 && open && beside.length);
    return row && show(row.beside);
  },
  // Win.
  200015: ({ now }) => {
    const rows = rowsOf(now, CHILD), four = rows.find(({ length, open, half }) => length === 4 && (open || half));
    if (four) return showRow(four);
    return fill(rows, 3, [['o-', '']], [['', '-o']]) || fill(rows, 2, [['oo-', '']], [['', '-oo']]);
  },
  // Stop the opponent, and get more stones in a row at the same time.
  200016: ({ now }) => {
    const all = rowsOf(now, OPPONENT).filter(({ length, open }) => length > 1 && open)
      .flatMap((row) => [row.at(-1), row.at(1)]);
    const both = all.filter((place) => adds(now, place, CHILD));
    return both.length > 0 && show(all, [...new Set(both)]);
  },
  // Get two open rows of three that share a stone.
  200017: ({ now }) => {
    const rows = rowsOf(now, CHILD).filter(({ open }) => open), twos = rows.filter(({ length }) => length === 2);
    const threes = rows.filter(({ length }) => length === 3);
    for (const row of twos) {
      const found = [];
      for (const place of row.beside) {
        const own = [...row.stones, place];
        const meets = threes.some((three) => three.stones.filter((at) => own.includes(at)).length === 1);
        if (meets || (!found.length && crosses(row, place))) found.push(place);
      }
      if (found.length) return show(found);
    }
    return null;

    function crosses(row, place) {
      return twos.some((other) => !isSame(row, other) && other.beside.includes(place));
    }
  },
  // Make an open row of four.
  200018: ({ now }) => {
    const rows = rowsOf(now, CHILD);
    const row = rows.find(({ length, open, beside }) => length === 3 && open && beside.length);
    return row ? show(row.beside) : fill(rows, 2, [['-o-', '-']], [['-', '-o-']]);
  },
  // Make a row of four that is open at one end.
  200019: ({ now }) => {
    const rows = rowsOf(now, CHILD);
    for (const row of rows.filter(({ length }) => length === 3)) {
      if (row.fits('x', '--')) return show([row.at(1)]);
      if (row.fits('x-', '-x')) return show([row.at(-1), row.at(1)]);
      if (row.fits('--', 'x')) return show([row.at(-1)]);
    }
    return fill(rows, 2, [['-o-', 'x'], ['xo-', '-']], [['x', '-o-'], ['-', '-ox']]);
  },
};

const isSame = (one, two) => one.stones[0] === two.stones[0] && one.stones[1] === two.stones[1];

// The gap in a row: before one of this length if it looks like the first patterns, behind it if it looks like the
// others.
function fill(rows, length, before, behind) {
  for (const row of rows.filter((one) => one.length === length)) {
    const fits = (patterns) => patterns.some(([left, right]) => row.fits(left, right));
    if (fits(behind)) return show([row.at(1)]);
    if (fits(before)) return show([row.at(-1)]);
  }
  return null;
}

export const CONDITIONS = { after: AFTER, before: { ...COULD, ...OPPONENT_HAS } };

export class Teacher extends Hints {
  constructor(data, level, told, interviews) { super(data, HINTS + level, CONDITIONS, told, interviews); }

  // The most important thing to say after a move, or null; see find in ../hints.js.
  lookAt({ player, place, after }, told) { return this.find(player === CHILD, { now: after, place }, told); }
}
