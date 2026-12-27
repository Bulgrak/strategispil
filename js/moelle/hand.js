// What a finger or the mouse does on Mølle's board. A piece can be dragged to its place, as in the game from 1996. One
// can also tap the piece, and then the place. A new piece needn't be tapped first.
//
// The mouse is exact, but a finger isn't, and on a phone, some places are only 14 points apart. So what can be done
// goes before what can't. Where two things are too close together to tell which one is meant, a magnifying glass shows
// them: when the finger stays there for a moment, or after a quick tap. In that case, the next tap chooses.

import { CROWDED, Lens, STAY, UNSURE } from '../lens.js';
import { HEIGHT, WIDTH } from '../stage.js';
import { distance } from '../ways.js';
import { isOn } from './board.js';
import { PLACES } from './rules.js';

const REACH = 28;            // how far beside a place or a piece a click still counts, in pixels of the picture
// How far the mouse has to move until a piece follows it, and a finger, which depends on how far off it may be (slack).
const DRAG = 5, DRAG_OF_FINGER = 0.8;

export class Hand {
  // game: see game.js. The hand asks it for options(piece), and tells it what has been done: playMove(move, dropped),
  // or reject(target, piece) if that is no move.
  constructor(game) {
    this.game = game;
    this.finger = null;      // the one that is down: { point, start, slack, since, piece, offset, first, isLate, goal }
    this.lens = null;        // the magnifying glass. Without a finger, it waits for the next tap
  }

  get isBusy() { return this.finger !== null; }

  // Forgets the finger. Where it is doesn't matter any more, because the position on the board has changed.
  forget() {
    const { board } = this.game;
    this.finger = this.lens = null;
    if (board) { board.held = null; board.marked = []; }
  }

  // Whether the glass waits for a tap, and this is one.
  waitsAt(point) { return this.lens !== null && !this.finger && this.lens.covers(point); }

  // Whether a click there is for the board, even if one of the figures is there, too. The mouse means what one sees,
  // such as the Viking's arm on a piece. But a finger that is near something that can be used means that.
  hits(point, slack) {
    return this.game.board.covers(point)
      || (slack > 0 && this.near(point).some(({ good, away }) => good && away <= slack));
  }

  // Whether the mouse pointer should show that a click there does something.
  invites(point) {
    const { target } = this.find(point, 0);
    return target !== null && target.good;
  }

  // --- a finger goes down, moves, and goes up again

  // slack: how far off a finger may be, 0 for the mouse. isLate: whether this has already ended something else, so that
  // it needn't hit anything. goal: the place where a piece was just going, or null. A click there is ignored: it may be
  // the second half of a double click, or the player hasn't seen yet that the place isn't free any more.
  press(point, slack, { isLate, goal }) {
    const glass = this.waitsAt(point) ? this.lens : null, near = this.near(point);
    this.lens = glass;
    const { target } = this.find(glass ? glass.through(point) : point, slack);
    this.finger = {
      point, start: point, slack, since: this.game.clock.now, piece: null, offset: null, first: target, glass, isLate,
      goal,
    };
    if (!glass && !this.game.options().takes) {
      const own = near.filter(({ piece, good }) => piece && good), [nearest] = slack ? own : near;
      if (nearest && own.includes(nearest) && nearest.away <= (slack || REACH)) this.finger.piece = nearest.piece;
    }
    this.mark(target);
  }

  move(point) {
    const { finger, lens } = this, { slack, glass, start } = finger, { held } = this.game.board;
    finger.point = point;
    if (held) { this.drag(); return; }
    const { target } = this.find(glass ? glass.through(point) : point, slack), isGood = target !== null && target.good;
    if (lens && !glass && !isGood) {              // it leaves what was in the glass, and a piece comes along
      this.lens = null;
      if (finger.piece) { this.pickUp(point); return; }
    } else if (lens && !glass) {
      this.lens = new Lens(point);
      if (finger.piece && target.piece) finger.piece = target.piece;
    } else if (finger.piece && distance(point, start) > (slack ? slack * DRAG_OF_FINGER : DRAG)) {
      this.pickUp(start);
      return;
    }
    this.mark(target);
  }

  release() {
    const { finger, lens } = this, { board } = this.game, { point, slack, glass, first, isLate, goal } = finger;
    if (board.held) { this.drop(); return; }
    const { target, rival } = this.find(glass ? glass.through(point) : point, slack);
    this.finger = this.lens = null;
    this.mark(null);
    if (lens) {
      if (target && target.good) this.click(target);
    } else if (first && !first.good) {            // it has gone down on something that can't be used
      if (first.place === null || first.place !== goal) this.click(first);
    } else if (rival && rival.away - target.away < slack * UNSURE) {
      this.lens = new Lens(point);
      const shown = this.near(point).filter(({ place }) => isOn(place) && this.lens.shows(board.spotOf(place)));
      board.marked = shown.filter(({ good }) => good).map(({ place, piece }) => piece || place);
    } else if (target || !isLate) {
      this.click(target);
    } else {
      board.chosen = null;
    }
  }

  // A finger that stays where several things are close together gets the glass.
  tick() {
    const { finger, lens } = this, { clock, board } = this.game;
    if (!finger || !finger.slack) return;
    const { rival } = this.find(finger.point, finger.slack);
    if (!rival || rival.away > finger.slack * CROWDED) {
      finger.since = clock.now;
      if (board.held) this.lens = null;
    } else if (!lens && clock.now - finger.since >= STAY) {
      this.lens = new Lens(finger.point);
    }
  }

  // --- what it does

  // target: see near(); or null if there is nothing.
  click(target) {
    const { game } = this, { board } = game, { chosen } = board;
    if (!target || !target.good) {
      if (!target) board.chosen = null;
      game.reject(target, target && chosen);
    } else if (game.options().takes) {
      game.playMove({ from: target.place, to: null });
    } else if (target.piece) {
      board.chosen = target.piece === chosen ? null : target.piece;
    } else {
      game.playMove({ from: chosen && isOn(chosen.at) ? chosen.at : null, to: target.place });
    }
  }

  // A piece begins to follow the finger. from: where the finger has got hold of it.
  pickUp(from) {
    const { finger } = this, { board } = this.game, [x, y] = finger.piece.spot || from;
    finger.offset = [x - from[0], y - from[1]];
    board.chosen = null;
    board.marked = [];
    board.hold(finger.piece, [x, y]);
    this.drag();
  }

  // A finger hides the piece. So over a place where the piece can go, it is there already.
  drag() {
    const { finger } = this, { board } = this.game, { point, offset, slack } = finger;
    const { target } = this.find(point, slack), isThere = slack > 0 && target !== null && target.good;
    const inside = (at, size) => Math.max(0, Math.min(size - 1, at));
    board.hold(board.held.piece, isThere ? board.spotOf(target.place)
      : [inside(point[0] + offset[0], WIDTH), inside(point[1] + offset[1], HEIGHT)]);
    if (this.lens) this.lens = new Lens(point);
  }

  drop() {
    const { finger: { point, slack }, game } = this, { board } = game, { piece } = board.held;
    const { target } = this.find(point, slack), from = isOn(piece.at) ? piece.at : null;
    this.finger = this.lens = null;
    if (target && target.good) {
      board.putDown(target.place);
      game.playMove({ from, to: target.place }, true);
      return;
    }
    board.putDown(null);
    const isBack = from !== null ? target !== null && target.place === from
      : !target && board.pile(piece.player, point).some(([, away]) => away <= REACH);
    if (!isBack) game.reject(target, piece);
  }

  mark(target) { this.game.board.marked = target && target.good ? [target.piece || target.place] : []; }

  // --- what is there

  // What is meant by a click at a point: target, or null if there is nothing. rival: what else might be meant. Both are
  // as below. When a piece is to be taken, empty places are nothing.
  find(point, slack) {
    const near = this.near(point), [nearest] = near, { chosen } = this.game.board;
    const useful = near.filter(({ good, place, piece }) => good && isOn(place) && (piece === null || piece !== chosen));
    const target = [useful[0], near.find(({ good }) => good)].find((one) => one && one.away <= slack)
      || (nearest.away <= REACH && (nearest.piece || !this.game.options().takes) ? nearest : null);
    return { target, rival: (target && target === useful[0] && useful[1]) || null };
  }

  // All places and pieces, the nearest first: { place, piece, away, good }. place: null if the piece isn't on the board
  // yet. piece: null if the place is empty. good: whether something can be done with it now. What is in the barrel is
  // only there for the player who can put it on the board.
  near(point) {
    const { game } = this, { board } = game, held = board.held ? board.held.piece : null;
    const { pieces, places } = game.options(held || board.chosen), all = [];
    for (let place = 0; place < PLACES; place++) {
      const there = board.pieceAt(place) || null, piece = there === held ? null : there;
      const good = piece ? !held && pieces.includes(piece) : places.includes(place);
      all.push({ place, piece, away: distance(board.spotOf(place), point), good });
    }
    for (const player of held ? [] : [0, 1]) {
      for (const [piece, away] of board.pile(player, point)) {
        const good = pieces.includes(piece);
        if (good || piece.spot) all.push({ place: null, piece, away, good });
      }
    }
    return all.sort((one, two) => one.away - two.away);
  }

  // The magnifying glass, which is in front of everything else.
  parts() { return this.lens ? [{ picture: this.lens }] : []; }
}
