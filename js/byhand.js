// A game in which fingers do more than click: they put pieces or stones on the board. How they do that is in hand.js of
// each game. Its class Hand has
//   press(point, slack, { isLate, goal }), move(point), release(), tick(), forget(), parts(), isBusy
//   waitsAt(point)        whether the magnifying glass waits for a tap, and this is one
//   hits(point, slack)    whether a click is for the board, even if one of the figures is there, too
//   invites(point)        whether the mouse pointer should show that a click there does something

import { Game } from './game.js';

export class GameByHand extends Game {
  // A game has to make its hand in prepare(). Besides, it needs goal: the place where a piece is just going, while one
  // can't see it there yet, or null.

  forget() {
    super.forget();
    this.hand.forget();
  }

  tick(ms) {
    super.tick(ms);
    this.hand.tick();
    if (this.hand.isBusy) this.wake();
  }

  targetOnBoard(x, y, slack) {
    const figure = this.figureAt(x, y);
    return figure && !this.hand.hits([x, y], slack) ? { kind: 'figure', name: figure } : { kind: 'board' };
  }

  press(x, y, slack = 0) {
    const { hand, director, board, panel } = this;
    if (hand.isBusy) this.cancel();                      // a finger can come while the mouse is dragging something
    let kind = 'board';
    if (panel || !hand.waitsAt([x, y])) {
      super.press(x, y, slack);
      kind = panel || this.isAtDoor ? null : this.held.target.kind;            // it may have ended a film
    }
    if (kind !== 'board') hand.forget();
    if (kind !== 'board' && kind !== 'figure') return;
    // Whatever goes on, a click on the board or on a figure ends it.
    const isLate = !director.idle || board.isBusy, goal = isLate ? this.goal : null;
    if (isLate) { director.hush(); board.finish(); }
    this.endHabits();
    if (kind === 'board') hand.press([x, y], slack, { isLate, goal }); else this.answer();
  }

  move(x, y) { if (this.hand.isBusy) this.hand.move([x, y]); else super.move(x, y); }

  release() {
    if (!this.hand.isBusy) { super.release(); return; }
    this.held = null;
    this.hand.release();
    this.wake();
  }

  cancel() {
    super.cancel();
    this.hand.forget();
  }

  invites(x, y) {
    if (this.panel) return this.panel.invites(x, y);
    const { kind } = this.targetAt(x, y);
    return kind === 'button' || kind === 'figure' || (kind === 'board' && this.hand.invites([x, y]));
  }

  parts() { return [...super.parts(), ...this.hand.parts()]; }
}
