// What the teacher (the hyena or the bird) sees on the board: moves that the child could make, and what the last
// one has achieved. The conditions are those of the program from 1996, so that they fit what she says. The child is
// player 0. Each condition returns null, or which holes are to light up: first some holes, then perhaps others.

import { HOLES, STORES, emptySide, opposite, play, playable, totals } from './rules.js';
import { Hints } from '../hints.js';

const CHILD = 0, OPPONENT = 1;

const movesOf = (stones, player) => playable({ stones, player }).map((hole) => play({ stones, player }, hole));
const bonuses = (stones, player) => movesOf(stones, player).filter(({ again }) => again);
const captures = (stones, player) => movesOf(stones, player).filter(({ capture }) => capture);
const lastPlace = ({ path }) => path[path.length - 1];      // where a capture happens, too
const stonesAfter = (move) => move.after.stones;
const light = (first, second = []) => ({ first, second });

// The first result that isn't null.
function firstOf(list, what) {
  for (const item of list) {
    const result = what(item);
    if (result) return result;
  }
  return null;
}

// How many turns a player has left without getting stones from the other one, if they are used up as slowly as
// possible: always with the hole nearest to the store. Another turn as a bonus counts as part of the same one.
function turnsLeft(stones, player) {
  const side = HOLES[player].map((hole) => stones[hole]);
  for (let turns = 0; ;) {
    let i = side.length - 1;
    while (i >= 0 && side[i] === 0) i--;
    if (i < 0) return turns;
    const count = side[i], away = side.length - i;
    if (count > away + HOLES[player].length) return Infinity;      // they come round to this side again
    side[i] = 0;
    for (let k = i + 1; k < side.length && k <= i + count; k++) side[k]++;
    if (count !== away || side.every((left) => left === 0)) turns++;
  }
}

// The same, but without giving the other player any stones.
function turnsWithoutGiving(stones, player) {
  for (let turns = 0, now = stones; ;) {
    const hole = [...HOLES[player]].reverse().find((one) => now[one] > 0 && now[one] <= STORES[player] - one);
    if (hole === undefined) return turns;
    const move = play({ stones: now, player }, hole);
    now = stonesAfter(move);
    if (!move.again || emptySide(now, player)) turns++;
  }
}

// Two bonus turns and then a capture.
function longCapture(stones, player) {
  return firstOf(bonuses(stones, player), (one) => firstOf(bonuses(stonesAfter(one), player),
    (two) => (captures(stonesAfter(two), player).length ? { first: one.hole, second: two.hole } : null)));
}

const captureTargets = (stones) => new Set(captures(stones, CHILD).map(lastPlace)).size;

// The only capture that the child can make, compared with what the opponent could capture after it among the holes
// that it passes.
function exchange(stones) {
  const [own, ...others] = captures(stones, CHILD);
  if (!own || others.length) return null;
  const last = lastPlace(own), after = stonesAfter(own);
  const passed = (hole) => hole <= last && (own.hole < last ? hole >= own.hole : hole <= own.hole);
  const losses = captures(after, OPPONENT).map((move) => opposite(lastPlace(move))).filter(passed);
  const loss = Math.max(0, ...losses.map((hole) => after[hole]));
  return loss ? { hole: own.hole, gain: stones[opposite(last)], loss } : null;
}

// Whether the child is behind and soon out of stones.
function nearlyOut(stones) {
  const [own, other] = totals({ stones });
  return own < other && turnsLeft(stones, CHILD) <= 3;
}

const RIGHTMOST = 5, FULL = 7;         // with one more, its stones come round to the child's side

const fillsRightmost = (stones) => movesOf(stones, CHILD)
  .find(({ hole, path }) => hole !== RIGHTMOST && path.includes(RIGHTMOST));

// Before the child's move, by the numbers of the events. stones: the position.
const BEFORE = {
  // A capture.
  300027: (stones) => firstOf(captures(stones, CHILD), ({ hole }) => light([hole])),
  // Another turn.
  300028: (stones) => firstOf(bonuses(stones, CHILD), ({ hole }) => light([hole])),
  // Two more turns, one after the other.
  300029: (stones) => firstOf(bonuses(stones, CHILD), (one) => firstOf(bonuses(stonesAfter(one), CHILD),
    (two) => light([one.hole], [two.hole]))),
  // The opponent could capture. Filling the hole where he would do it prevents that.
  300030: (stones) => firstOf(captures(stones, OPPONENT), (threat) => {
    const target = lastPlace(threat);
    return movesOf(stones, CHILD).some(({ hole, path }) => hole !== opposite(target) && path.includes(target))
      ? light([target]) : null;
  }),
  // The opponent could capture the stones in one of the child's holes.
  300031: (stones) => firstOf(captures(stones, OPPONENT), (threat) => {
    const hole = opposite(lastPlace(threat));
    return stones[hole] > 1 ? light([hole]) : null;
  }),
  // The child is ahead, and can wait until the opponent is out of stones.
  300032: (stones) => {
    const [own, other] = totals({ stones });
    return own > other && turnsLeft(stones, CHILD) > 1
      && turnsWithoutGiving(stones, CHILD) >= turnsLeft(stones, OPPONENT) ? light([]) : null;
  },
  // Another turn, and then a capture into the hole that has become empty.
  300033: (stones) => firstOf(bonuses(stones, CHILD), (one) => (
    captures(stonesAfter(one), CHILD).some((two) => lastPlace(two) === one.hole) ? light([one.hole]) : null)),
  // Several holes give another turn, but only in the right order.
  300034: (stones) => {
    const all = bonuses(stones, CHILD), good = all.filter((one) => bonuses(stonesAfter(one), CHILD).length);
    if (!good.length || good.length === all.length) return null;
    const one = good[good.length - 1], [two] = bonuses(stonesAfter(one), CHILD);
    return light([...new Set([one.hole, two.hole])], [one.hole]);
  },
  // An empty hole of the opponent across from the child's stones, which he can't reach.
  300035: (stones) => firstOf(HOLES[OPPONENT], (hole) => (
    stones[hole] === 0 && stones[opposite(hole)] > 1
      && !movesOf(stones, OPPONENT).some((move) => lastPlace(move) === hole) ? light([opposite(hole)]) : null)),
  // Never comes, as its condition can't be true. It is here because the program may begin with it, see hints.js.
  300036: () => null,
  // Playing a hole makes it possible to capture into it.
  300037: (stones) => firstOf(movesOf(stones, CHILD), (one) => (
    !one.again && captures(stonesAfter(one), CHILD).some((two) => lastPlace(two) === one.hole)
      ? light([one.hole]) : null)),
  // The child could soon be out of stones, but the opponent is ahead, and will have to give some.
  300038: (stones) => (nearlyOut(stones)
    && HOLES[CHILD].some((hole) => stones[opposite(hole)] >= hole + 2) ? light([]) : null),
  // The rightmost hole should get so many stones that they come round to the child's side.
  300039: (stones) => {
    if (!nearlyOut(stones)) return null;
    const one = stones[RIGHTMOST] === FULL && fillsRightmost(stones);
    if (one) return light([one.hole]);
    if (stones[RIGHTMOST] < 2 || stones[RIGHTMOST] > FULL) return null;
    return firstOf(bonuses(stones, CHILD), (move) => (stonesAfter(move)[RIGHTMOST] === FULL
      && fillsRightmost(stonesAfter(move)) ? light([RIGHTMOST], [move.hole]) : null));
  },
  // A move after which two different captures are possible.
  300040: (stones) => (captureTargets(stones) > 1 ? null : firstOf(movesOf(stones, CHILD),
    (one) => (captureTargets(stonesAfter(one)) === 2 ? light([one.hole]) : null))),
  // Both could capture. The child would get more stones, or fewer.
  300041: (stones) => {
    const both = exchange(stones);
    return both && both.gain > both.loss ? light([both.hole]) : null;
  },
  300042: (stones) => {
    const both = exchange(stones);
    return both && both.gain < both.loss ? light([both.hole]) : null;
  },
  // A move that would give the opponent the stones for a capture.
  300043: (stones) => firstOf(movesOf(stones, CHILD), (one) => {
    const last = one.hole + one.path.length;
    return last > STORES[CHILD] && last < STORES[OPPONENT]
      && captures(stonesAfter(one), OPPONENT).some(({ hole }) => hole <= last) ? light([one.hole]) : null;
  }),
  // The opponent could capture after two bonus turns, and a move prevents that.
  300044: (stones) => {
    const threat = longCapture(stones, OPPONENT);
    return threat && firstOf(movesOf(stones, CHILD),
      (one) => (longCapture(stonesAfter(one), OPPONENT) ? null : light([threat.first], [one.hole])));
  },
  // The child could do that.
  300045: (stones) => {
    const found = longCapture(stones, CHILD);
    return found && light([found.first], [found.second]);
  },
  // A stone in the empty hole beside another one makes a capture possible on the next turn.
  300046: (stones) => (captures(stones, CHILD).length || bonuses(stones, CHILD).length ? null
    : firstOf(movesOf(stones, CHILD), (one) => {
      const next = one.hole + 1;
      return next < STORES[CHILD] && stones[next] === 0
        && captures(stonesAfter(one), CHILD).some(({ hole }) => hole === next) ? light([one.hole]) : null;
    })),
};

// After the child's move. before, now: the stones; move: the move; inARow: how many moves in this turn, with it.
const AFTER = {
  // The opponent could have captured. Now his hole isn't empty any more, or the child's is.
  300020: ({ before, now }) => firstOf(captures(before, OPPONENT), (threat) => (
    now[lastPlace(threat)] > 0 ? light([lastPlace(threat)]) : null)),
  300021: ({ before, now }) => firstOf(captures(before, OPPONENT), (threat) => {
    const hole = opposite(lastPlace(threat));
    return before[hole] > 0 && now[hole] === 0 ? light([hole]) : null;
  }),
  // A capture after one bonus turn, and after several.
  300022: ({ move, inARow }) => (move.capture && inARow === 2 ? light([]) : null),
  300023: ({ move, inARow }) => (move.capture && inARow > 2 ? light([]) : null),
  // The next turn has two different captures.
  300024: ({ before, now }) => {
    const next = captures(now, CHILD);
    return captureTargets(before) < 2 && captureTargets(now) === 2 && next.length === 2
      ? light(next.map(({ hole }) => hole)) : null;
  },
  // The opponent can capture stones, too, but fewer.
  300025: ({ now, move }) => {
    if (!move.capture) return null;
    const loss = Math.max(0, ...captures(now, OPPONENT).map((threat) => now[opposite(lastPlace(threat))]));
    return loss > 0 && loss < move.capture.count - 1 ? light([]) : null;
  },
};

export class Teacher extends Hints {
  constructor(data, level, told, interviews) {
    super(data, 23200 + level, { before: BEFORE, after: AFTER }, told, interviews);
  }

  // Both return null, or the most important thing to say: { event, first, second }. told: how often each hint has come
  // in this game.
  before(stones, told) { return this.find(false, stones, told); }

  // what: { before, now, move, inARow }, see AFTER.
  after(what, told) { return this.find(true, what, told); }
}
