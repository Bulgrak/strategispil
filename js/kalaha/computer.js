// The computer player of the game from 1996: the same search, the same way of judging a position, and the
// same ten levels. A faster computer only makes it think shorter.

import { HOLES, STORES, emptySide, opposite, playable } from './rules.js';
import { below, oneOf, shuffled } from '../chance.js';

// Per level: how many moves it looks ahead, how often it plays a move at random (in percent), how long it
// may think (times half a second to a second), and how much better a move must look after thinking further
// before it changes its mind.
const LEVELS = [
  [2, 60, 1, 100], [2, 55, 1, 100], [2, 50, 1, 100], [4, 45, 2, 95], [4, 40, 2, 90],
  [4, 35, 2, 90], [4, 30, 3, 90], [6, 25, 3, 80], [6, 15, 4, 80], [12, 0, 5, 75],
];

const WON = 10000;

// Returns the hole to play. level: 1 to 10; each: how many stones the holes had at the start.
export function chooseHole(position, level, each) {
  const [depth, careless, patience, stubborn] = LEVELS[level - 1], holes = playable(position);
  if (below(100) < careless) return oneOf(holes);
  if (holes.length === 1) return holes[0];
  const until = Date.now() + 500 * patience + below(500 * patience);
  const search = new Search(position.player, each, until);
  let kept = null, waited = 0;
  try {
    for (let ahead = 2; ahead <= depth; ahead += 2) {
      const found = search.best(position, shuffled(holes), ahead, kept);
      // The move found before is tried first, so its score with the longer look ahead is known, too.
      if (!kept || found.score > found.first + stubborn * ++waited) { kept = found; waited = 0; }
    }
  } catch (reason) { if (reason !== OUT_OF_TIME) throw reason; }
  return kept ? kept.hole : oneOf(holes);
}

const OUT_OF_TIME = Symbol('out of time');

class Search {
  constructor(player, each, until) { this.player = player; this.each = each; this.until = until; this.count = 0; }

  best({ stones, player }, holes, ahead, before) {
    const order = before ? [before.hole, ...holes.filter((hole) => hole !== before.hole)] : holes;
    let hole = order[0], alpha = -2 * WON, first = null;
    for (const next of order) {
      const score = this.after(stones, player, next, ahead, alpha, 2 * WON);
      if (first === null) first = score;
      if (score > alpha) { alpha = score; hole = next; }
    }
    return { hole, score: alpha, first };
  }

  // The score after a move, from this computer player's side.
  after(stones, player, hole, ahead, alpha, beta) {
    const next = stones.slice(), store = STORES[player], other = STORES[1 - player];
    let place = hole, left = stones[hole];
    next[hole] = 0;
    while (left > 0) {
      place = place === 13 ? 0 : place + 1;
      if (place !== other) { next[place]++; left--; }
    }
    if (place === store) return this.score(next, player, ahead, alpha, beta);        // another turn
    if (next[place] === 1 && place >= HOLES[player][0] && place < store && next[opposite(place)] > 0) {
      next[store] += 1 + next[opposite(place)];
      next[place] = next[opposite(place)] = 0;
    }
    return this.score(next, 1 - player, ahead - 1, alpha, beta);
  }

  score(stones, player, ahead, alpha, beta) {
    if ((++this.count & 1023) === 0 && Date.now() > this.until) throw OUT_OF_TIME;
    if (ahead === 0 || emptySide(stones, 0) || emptySide(stones, 1)) return this.judge(stones);
    const own = player === this.player;
    for (let i = 5; i >= 0; i--) {
      const hole = HOLES[player][i];
      if (stones[hole] === 0) continue;
      const score = this.after(stones, player, hole, ahead, alpha, beta);
      if (own) { if (score > alpha) alpha = score; } else if (score < beta) beta = score;
      if (beta <= alpha) break;
    }
    return own ? alpha : beta;
  }

  judge(stones) {
    const own = stones[STORES[this.player]], other = stones[STORES[1 - this.player]];
    const side = (player) => HOLES[player].reduce((sum, hole) => sum + stones[hole], 0);
    const ownSide = side(this.player), otherSide = side(1 - this.player);
    if (ownSide === 0 || otherSide === 0) {
      const mine = own + ownSide, theirs = other + otherSide;
      return mine > theirs ? WON + mine : mine === theirs ? 0 : -WON - theirs;
    }
    const half = 6 * this.each, left = 12 * this.each - own - other;
    if (own > half) return own + 1999;
    if (other > half) return own - 999;
    if (own === half) return left + 1000;
    if (other === half) return -100 - left;
    const needed = half - own + 1;
    return needed === left ? -needed : 1000 - Math.trunc(1000 * needed / left);
  }
}
