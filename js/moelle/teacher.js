// The teacher: comments on moves, and shows the child what it could do. When she does so, and what she shows, is as in
// the game from 1996. The tables in its data say which hints come at which level, and how often. (They have one more,
// 100030, but the program from 1996 never gives it: its condition can't be true.)

import { inMill, mayLeap, moves, movesOf, onBoard, play, takeable } from './rules.js';
import { chances, doubleMills, forks, hasChanceAt, millPlace, shutMills, traitsOf } from './patterns.js';
import { Hints } from '../hints.js';

export const CHILD = 0, OPPONENT = 1;

// The conditions below can look at
//   from, to   the last move: to is null if a piece was taken
//   mill       the mill that it has made, or null
//   before     the position before it
//   now        the position after it
//   traits     what it has led to for the player who has made it (patterns.js)
//   earlier    the same for the move before it
// They return something false, or the places to show: the first ones, and others that come later.

const show = (first = [], second = []) => ({ first, second });
const showTarget = (move) => move && show([move.to]);
const put = (position, place, player) => (
  { ...position, places: position.places.map((who, at) => (at === place ? player : who)) });

// After a move of the child.
const AFTER = {
  // Only three of the opponent's pieces are left.
  100018: ({ to, before, now }) => to === null && now.left[OPPONENT] === 0 && onBoard(before, OPPONENT) === 4 && show(),
  // It has stopped a mill; the same with a mill of its own.
  100036: ({ to, before }) => hasChanceAt(before, OPPONENT, to) && show([to]),
  100037: ({ to, mill, before }) => mill && hasChanceAt(before, OPPONENT, to) && show([to]),
  // It has opened a mill, to close it again.
  100038: ({ traits }) => traits.opened !== null && show(),
  // It has made a mill, and can now take a piece that the opponent needs for one.
  100039: ({ to, mill, before, now }) => {
    if (!mill) return null;
    const needed = chances(before, OPPONENT).filter(({ line }) => !line.includes(to)).flatMap(({ line }) => line);
    const free = takeable(now, OPPONENT), place = needed.find((one) => free.includes(one));
    return place !== undefined && show([place]);
  },
  // It has two chances for a mill at the same time. (The first time in a game, and later.)
  100040: madeFork(CHILD),
  100041: madeFork(CHILD),
  // The opponent can't close his mill again.
  100042: ({ to, earlier }) => to !== null && earlier.opened === to && show([to]),
  // It has made a mill, and can now take a piece that stands in the way of another one.
  100043: ({ mill, now }) => {
    if (!mill || onBoard(now, CHILD) < 5) return null;
    const place = takeable(now, OPPONENT).find((one) => hasChanceAt(put(now, one, null), CHILD, one));
    return place !== undefined && show([place]);
  },
  // It has a double mill.
  100045: madeDouble,
  100046: madeDouble,
  // The opponent can't open a mill any more; nor move the piece of his double mill.
  100047: ({ to, now }) => to !== null && isShut(now, OPPONENT, to) && show([to]),
  100048: ({ to, earlier }) => earlier.double && earlier.double.gap === to && show([to]),
};

// Before a move of the child: what it could do.
const COULD = {
  // Win, because the opponent couldn't move any more.
  100017: ({ now }) => !now.leap && showTarget(moves(now).find((move) => play(now, move).winner !== null)),
  // Make a mill; stop one, if there is only one way to do that; or both.
  100019: ({ now }) => {
    const place = millPlace(now, CHILD);
    return place !== null && show([place]);
  },
  100020: ({ now }) => {
    const all = moves(now).filter(({ to }) => hasChanceAt(now, OPPONENT, to));
    return all.length === 1 && showTarget(all[0]);
  },
  100022: ({ now }) => showTarget(moves(now).find((move) => (
    play(now, move).mill && hasChanceAt(now, OPPONENT, move.to)))),
  // Get two pieces on a line.
  100021: ({ now }) => showTarget(moves(now).find((move) => {
    const chance = chances(play(now, move).after, CHILD).find(({ line }) => line.includes(move.to));
    return chance && !chance.line.includes(move.from);
  })),
  // Get two chances for a mill at the same time.
  100024: ({ now }) => {
    if (now.left[CHILD] < 2) return null;
    for (const move of moves(now)) {
      const [fork] = forks(play(now, move).after, CHILD, move.to);
      if (fork) return show([move.to], fork);
    }
    return null;
  },
  // Not open a mill, because the opponent could then make one.
  100026: ({ now }) => {
    if (millPlace(now, CHILD) !== null || now.left[CHILD] > 0) return null;
    const place = movesOf(now, CHILD).some(({ from }) => inMill(now.places, from)) ? millPlace(now, OPPONENT) : null;
    return place !== null && show([place]);
  },
  // Use its double mill.
  100028: ({ to, now, earlier }) => {
    if (to === null || !earlier.double) return null;
    const same = doubleMills(now, CHILD).find(({ places }) => String(places) === String(earlier.double.places));
    return same && show([same.piece]);
  },
  // Keep the opponent from opening a mill.
  100029: ({ now }) => now.left[OPPONENT] === 0
    && showTarget(moves(now).find((move) => isShut(play(now, move).after, OPPONENT, move.to))),
  // Keep the opponent from getting a double mill, or from using it.
  100032: ({ now, traits }) => {
    if (traits.double) return null;
    const own = movesOf(now, CHILD);
    for (const move of movesOf(now, OPPONENT)) {
      const { after } = play({ ...now, player: OPPONENT }, move);
      for (const { places } of doubleMills(after, OPPONENT, move.to)) {
        const answer = own.find(({ to }) => places.includes(to));
        if (answer) return showTarget(answer);
      }
    }
    return null;
  },
  100033: ({ now, traits }) => traits.double && showTarget(moves(now).find(({ to }) => to === traits.double.gap)),
};

// Before a move of the child: what the opponent has done.
const OPPONENT_HAS = {
  // He has stopped a mill; opened one of his; or taken a piece that could have made one.
  100051: ({ to, before }) => hasChanceAt(before, CHILD, to) && show([to]),
  100052: ({ to, traits }) => traits.opened !== null && show([to]),
  100053: ({ from, to, now }) => {
    if (to !== null) return null;
    const back = { ...put(now, from, CHILD), player: CHILD };
    return movesOf(back, CHILD).some((move) => move.from === from && play(back, move).mill) && show([from]);
  },
  // He has two chances for a mill, or a double mill.
  100054: madeFork(OPPONENT),
  100057: madeDouble,
  100058: madeDouble,
  // The child can't close its mill again; can't open one; or can't move the piece of its double mill.
  100055: ({ to, earlier }) => to !== null && earlier.opened === to && show([to]),
  100059: ({ to, now }) => to !== null && now.left[CHILD] === 0 && isShut(now, CHILD, to) && show([to]),
  100060: ({ to, earlier }) => earlier.double && earlier.double.gap === to && show([to]),
  // The child can close his mill before he does.
  100023: ({ now, traits }) => traits.opened !== null && showTarget(moves(now).find(({ to }) => to === traits.opened)),
};

function madeFork(player) {
  return ({ to, now, traits: { fork } }) => (
    to !== null && now.left[player] > 0 && fork && fork.includes(to) && show(fork));
}

function madeDouble({ from, to, traits: { double } }) {
  if (!double) return null;
  const { places, piece, gap } = double;
  // Not if a piece has only gone from one of the two lines to the other: then it is an old one.
  const fresh = to === null ? gap === from : to === piece ? gap !== from : places.includes(to);
  return fresh && show(places, [piece]);
}

// Whether a player can't open a mill any more, because of the piece in this place.
function isShut(position, player, place) {
  return !mayLeap(position, player) && shutMills(position, player).some((places) => places.includes(place));
}

const before = Object.fromEntries(Object.entries(COULD).map(([event, check]) => (
  [event, (about) => !about.mill && check(about)])));                    // he has to take a piece first
export const CONDITIONS = { after: AFTER, before: { ...before, ...OPPONENT_HAS } };

const NOTHING = { opened: null, fork: null, double: null };

export class Teacher extends Hints {
  constructor(data, level, told, interviews) { super(data, 9000 + level, CONDITIONS, told, interviews); }

  // Has a look at a move. last: the one before it, { player, from, to }, or null. told: how often each hint has come in
  // this game. Returns null, or what to say about the move or about the child's next one: { event, first, second }.
  lookAt(move, last, told) {
    const { player, from, to, mill, before: was, after: now } = move;
    const traits = traitsOf(move), earlier = last ? traitsOf({ ...last, after: was }) : NOTHING;
    return this.find(player === CHILD, { from, to, mill, before: was, now, traits, earlier }, told);
  }
}
