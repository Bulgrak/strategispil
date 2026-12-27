// The computer player of the game from 1996: the same search, the same way of judging moves, and the same ten levels.
// It adds up what the moves of both sides are worth, and doesn't look at the position that they lead to.

import { LINES_AT, NEIGHBOURS, PIECES, PLACES } from './rules.js';
import { below } from '../chance.js';

// What a move is worth. All of it counts more the sooner it comes.
const WON = 100000, TAKEN = 2000, STOPPED = 800, PREPARED = 350, CONTESTED = 50, OPEN = 1;

// Per level: how far the computer player usually is from the best move.
const SPREAD = [0.6, 0.5, 0.43, 0.38, 0.33, 0.28, 0.23, 0.18, 0.08];

const PATIENCE = 30_000;               // ms. After that, it takes the best that it has found by then

// Returns the move to make: { from, to }. level: 1 to 10.
export function chooseMove(position, level) {
  const depth = level < 5 ? 3 : level < 8 ? 4 : 5, { left, lost, player, takes } = position, other = 1 - player;
  // It doesn't look so far ahead at the start of the game. What counts are the moves of the one who didn't begin.
  const second = left[player] + (takes ? 1 : 0) > left[other] ? player : other;
  const made = PIECES - left[second] + lost[1 - second], ahead = made < 2 ? depth - 2 : made < 7 ? depth - 1 : depth;
  const search = new Search(position, Date.now() + PATIENCE);
  let move = pick(search.all(2), level);
  try {
    if (ahead > 2) move = pick(search.all(ahead), level);
  } catch (reason) {
    if (reason !== OUT_OF_TIME) throw reason;
  }
  return move;
}

// One of the moves that were tried. Moves that seem equally good count as one.
function pick(tries, level) {
  const all = tries.filter(({ score }, i) => tries.findIndex((other) => other.score === score) === i)
    .sort((one, two) => two.score - one.score);
  const best = all[0].score, worst = all[all.length - 1].score;
  const wanted = level === 10 || best - worst < 10 ? best
    : worst + Math.trunc((best - worst) * skill(SPREAD[level - 1]) + 0.5);
  const away = ({ score }) => Math.abs(score - wanted), { from, to } = all.reduce((one, two) => (
    away(two) < away(one) ? two : one));
  return { from, to };
}

// How well it plays this time, from 0 to 1. The smaller the spread, the more often it is close to 1.
function skill(spread) {
  const bell = (x) => 1 - Math.exp(-x * x / (2 * spread * spread));
  for (;;) {
    const part = bell(Math.random()) / bell(1);
    if (part >= 0.5) return 2 * part - 1;
  }
}

const OUT_OF_TIME = Symbol('out of time');

// The board as bits, one for each place.
const bits = (places) => places.reduce((sum, place) => sum | 1 << place, 0);
const LINE_BITS = LINES_AT.map((lines) => lines.map(bits));
const OTHERS = LINES_AT.map((lines, place) => lines.flat().filter((other) => other !== place));
const has = (all, part) => (all & part) === part;

class Search {
  constructor({ places, left, lost, leap, player, takes }, until) {
    const own = [0, 1].map((who) => bits([...places.keys()].filter((place) => places[place] === who)));
    Object.assign(this, { own, left: [...left], lost: [...lost], leap, player, takes, until, count: 0, tries: null });
  }

  // Tries all moves, looking so many moves ahead. Returns [{ from, to, score }]. After the first one, a score that
  // isn't better than the ones before is only roughly right.
  all(ahead) {
    this.tries = [];
    this.best(this.player, this.takes, ahead, 0, -Infinity, Infinity, this.tries);
    return this.tries;
  }

  // The score that is reached if this player goes on. sum: what the moves so far are worth. tries: gets the moves.
  best(player, takes, ahead, sum, alpha, beta, tries = null) {
    if (ahead > 2 && (++this.count & 255) === 0 && Date.now() > this.until) throw OUT_OF_TIME;
    const own = player === this.player, sign = own ? 1 : -1, weight = own ? ahead : ahead + 1;
    const moves = this.list(player, takes);
    // Strange, but that is what the original does: it likes not being able to move.
    if (!moves.length) return sign * WON * weight;
    for (let i = moves.length - 1; i >= 0 && alpha < beta; i--) {
      const score = this.after(player, takes, moves[i], ahead, sum, alpha, beta, sign, weight);
      if (tries) {
        const from = takes || !this.left[player] ? moves[i] >> 5 : null, to = takes ? null : moves[i] & 31;
        tries.push({ from, to, score });
      }
      if (own) { if (score > alpha) alpha = score; } else if (score < beta) beta = score;
    }
    return own ? alpha : beta;
  }

  // The score after a move.
  after(player, takes, move, ahead, sum, alpha, beta, sign, weight) {
    const { own, left, lost } = this, other = 1 - player, from = move >> 5, to = move & 31;
    if (takes) {
      own[other] ^= 1 << from;
      lost[other]++;
      const won = lost[other] > PIECES - 3, now = sum + sign * weight * (won ? WON : TAKEN);
      const score = won || ahead === 1 ? now : this.best(other, false, ahead - 1, now, alpha, beta);
      lost[other]--;
      own[other] ^= 1 << from;
      return score;
    }
    const before = own[player], places = left[player] > 0;
    if (places) left[player]--; else own[player] ^= 1 << from;
    own[player] |= 1 << to;
    const [one, two] = LINE_BITS[to], mill = has(own[player], one) || has(own[player], two);
    const now = mill ? sum : sum + sign * this.worth(player, to, weight);
    const score = mill ? this.best(player, true, ahead, now, alpha, beta)
      : ahead === 1 ? now : this.best(other, false, ahead - 1, now, alpha, beta);
    own[player] = before;
    if (places) left[player]++;
    return score;
  }

  // What it is worth to have moved to a place, if that hasn't made a mill.
  worth(player, to, weight) {
    const own = this.own[player], theirs = this.own[1 - player], all = own | theirs, [one, two] = LINE_BITS[to];
    if (has(all, one) || has(all, two)) {
      const stopped = theirs | 1 << to;
      return weight + (has(stopped, one) || has(stopped, two) ? STOPPED : CONTESTED);
    }
    let sum = 0;
    for (const place of OTHERS[to]) {
      const bit = 1 << place, line = one & bit ? one : two;
      if (!(all & bit)) sum += weight + (has(own | bit, line) ? PREPARED : has(all | bit, line) ? CONTESTED : OPEN);
    }
    return sum;
  }

  // The moves of a player, each as from * 32 + to. The lists begin at a random place of the board.
  list(player, takes) {
    const own = this.own[player], theirs = this.own[1 - player], all = own | theirs, found = [], start = below(PLACES);
    if (takes) {
      const safe = (place) => LINE_BITS[place].some((line) => has(theirs, line));
      const pieces = round(start).filter((place) => theirs & 1 << place), free = pieces.filter((place) => !safe(place));
      return (free.length ? free : pieces).map((place) => place * 32);
    }
    if (this.left[player]) return round(start).filter((place) => !(all & 1 << place));
    const leaps = this.leap && PIECES - this.lost[player] < 4;
    for (const from of round(start)) {
      if (!(own & 1 << from)) continue;
      const reached = leaps ? round(below(PLACES)) : NEIGHBOURS[from];
      for (const to of reached) if (!(all & 1 << to)) found.push(from * 32 + to);
    }
    return found;
  }
}

// All places, from one of them on.
const ROUND = Array.from({ length: PLACES }, (_, start) => (
  Array.from({ length: PLACES }, (_, i) => (start + i) % PLACES)));
const round = (start) => ROUND[start];
