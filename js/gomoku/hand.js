// What a finger or the mouse does on Go-Moku's board. A stone appears where it goes down, follows it, and is put where
// it goes up again, as in the game from 1996.
//
// The mouse is exact, but a finger isn't, and it hides the stone. On a phone, the squares of a large board are only 12
// to 16 points wide. So for a finger, the stone is always in the square where it would be put, and free squares go
// before taken ones. If one can't tell which square is meant, a magnifying glass shows them: when the finger stays
// there for a moment, or after a quick tap. In that case, the next tap chooses.

import { CROWDED, Lens, STAY, UNSURE, ZOOM } from '../lens.js';
import { HEIGHT, WIDTH } from '../stage.js';
import { distance } from '../ways.js';

export class Hand {
  // game: see game.js. The hand asks it whether a stone may be put on a place, mayPut(place), and tells it what has
  // been done: touch() when a finger goes down on a square, and then playMove(place), or reject(place) if that is no
  // move.
  constructor(game) {
    this.game = game;
    this.finger = null;      // the one that is down: { point, slack, since, glass, first, hasStone, isLate, goal }
    this.lens = null;        // the magnifying glass. Without a finger, it waits for the next tap
  }

  get isBusy() { return this.finger !== null; }

  // Forgets the finger. Where it is doesn't matter any more, because the position on the board has changed.
  forget() {
    const { board } = this.game;
    this.finger = this.lens = null;
    if (board) board.held = null;
  }

  // Whether the glass waits for a tap, and this is one.
  waitsAt(point) { return this.lens !== null && !this.finger && this.lens.covers(point); }

  // Whether a click there is for the board, even if one of the figures reaches over it. The mouse means what one sees.
  hits(point, slack) {
    return slack > 0 && this.game.board.at(point) !== null && this.game.mayPut(this.find(point, slack).place);
  }

  invites(point) { return this.game.mayPut(this.game.board.at(point)); }

  // --- a finger goes down, moves, and goes up again

  // slack: how far off a finger may be, 0 for the mouse. isLate: whether this has already ended something else, so that
  // it needn't hit anything. goal: the place where a stone was just coming, or null. A click there is ignored: the
  // player hasn't seen yet that it isn't free any more.
  press(point, slack, { isLate, goal }) {
    const glass = this.waitsAt(point) ? this.lens : null;
    this.lens = glass;
    this.finger = { point, slack, since: this.game.clock.now, glass, isLate, goal };
    const { place } = this.target();
    Object.assign(this.finger, { first: place, hasStone: this.game.mayPut(place) });
    if (place !== null && place !== goal) this.game.touch();
    this.show();
  }

  move(point) {
    const { finger, lens } = this;
    finger.point = point;
    if (lens && !finger.glass) this.lens = this.target().place === null ? null : new Lens(point);
    this.show();
  }

  release() {
    const { finger, lens, game } = this, { first, hasStone, isLate, goal, point, slack } = finger;
    const { place, away, next } = this.target();
    this.finger = this.lens = null;
    this.show();
    if (!hasStone) {
      if (first === null ? !isLate : first !== goal) game.reject(first);
    } else if (!game.mayPut(place)) {
      if (!lens) game.reject(place);
    } else if (!lens && next - away < slack * UNSURE) {
      this.lens = new Lens(point);
    } else {
      game.playMove(place);
    }
  }

  // A finger that stays where the squares are close together gets the glass.
  tick() {
    const { finger, lens, game: { clock } } = this;
    if (!finger || !finger.hasStone || lens) return;
    if (this.target().next > finger.slack * CROWDED) finger.since = clock.now;
    else if (clock.now - finger.since >= STAY) this.lens = new Lens(finger.point);
  }

  // Shows the stone that would be put on the board now.
  show() {
    const { finger, game } = this, { board } = game;
    board.held = null;
    if (!finger || !finger.hasStone) return;
    const { player } = game.match.position, { place } = this.target(), [x, y] = finger.point;
    const inside = (at, size) => Math.max(0, Math.min(size - 1, at));
    if (!finger.slack) board.held = { player, spot: [inside(x, WIDTH), inside(y, HEIGHT)] };
    else if (game.mayPut(place)) board.held = { player, spot: board.spotOf(place) };
  }

  // --- what is there

  // What the finger means now, see find(). In the glass, everything is larger, so it is less far off there.
  target() {
    const { point, slack, glass } = this.finger;
    return glass ? this.find(glass.through(point), slack / ZOOM) : this.find(point, slack);
  }

  // What is meant by a click at a point: { place, away, next }. place: null if that is beside the board. away: how far
  // its middle is from the point. next: how far the next free place is.
  find(point, slack) {
    const { game } = this, { board, match } = game, exact = board.at(point, slack);
    const all = slack && match ? [...match.position.places.keys()].filter((place) => game.mayPut(place)) : [];
    const [nearest, second] = all.map((place) => ({ place, away: distance(board.spotOf(place), point) }))
      .sort((one, two) => one.away - two.away);
    if (!nearest || (nearest.place !== exact && nearest.away > slack)) return { place: exact, away: 0, next: Infinity };
    return { ...nearest, next: second ? second.away : Infinity };
  }

  // The magnifying glass, which is in front of everything else.
  parts() { return this.lens ? [{ picture: this.lens }] : []; }
}
