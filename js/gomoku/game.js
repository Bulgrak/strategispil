// A game of Go-Moku: whose turn it is, what a click means, and what is reported to the director. See ../game.js for
// what it has in common with the other games, and hand.js for what fingers do.

import { GameByHand } from '../byhand.js';
import { MOVE } from '../director.js';
import { CHILD, OPPONENT, hasGame, loadGame } from '../game.js';
import { Board } from './board.js';
import { Hand } from './hand.js';
import { CHOICES, SAVE } from './panel.js';
import { ROW, mayPlay, newGame, play } from './rules.js';
import { rowsOf } from './rows.js';
import { BOARD_TABLES, FIGURES, sceneOf } from './scenes.js';
import { Teacher } from './teacher.js';

const EVENTS = { opponentPuts: [20, MOVE] };

// Clicks that make no move: beside the board, and on a place of it. The second number is for a click of the same kind
// as the one before.
const CLICKS = {
  before: { beside: [9, 10], board: [9, 10] },
  start: { beside: [16, 17], board: [16, 17] },
  child: { beside: [21, 22], board: [25, 26] },
  opponent: { beside: [18, 19], board: [18, 19] },
  two: { beside: [30, 30], board: [29, 29] },
};

const WAITS = {
  before: [[40000, 6], [80000, 7], [120000, 8]],
  start: [[40000, 13], [80000, 14], [120000, 15]],
  child: [[40000, 27], [80000, 28]],
};

const PAUSE = 3000;                    // ms that the computer waits at least when all is quiet

const GOMOKU = {
  choice: { level: 1, expert: false, size: 12 },
  sceneOf, figures: FIGURES, board: 1105, boardTables: BOARD_TABLES, events: EVENTS, waits: WAITS, waitAgain: 40000,
  toolbar: { slab: 30000, light: 29232 }, choices: CHOICES, save: SAVE,
  others: [['IMG ', 29000, 30999], ['IMA ', 29000, 29999]],
  animations: [29000, 29001, 29002],
};

export const hasGomoku = (data) => hasGame(data, GOMOKU);
export const loadGomoku = (data) => loadGame(data, GOMOKU);

export class Gomoku extends GameByHand {
  get kind() { return GOMOKU; }

  prepare() { this.hand = new Hand(this); }

  makeBoard(scene) {
    return new Board(this, scene, {
      expert: () => this.isExpert,
      hand: () => {
        const opponent = this.figures.get(scene.opponent), { pose } = opponent.busy || opponent;
        return scene.hands && scene.hands[pose];
      },
      pointTo: (button, ms) => this.toolbar.pointTo(button, ms),
    });
  }

  makeTeacher(level) { return new Teacher(this.data, level, this.told); }

  // The board as it is now. before: see ../game.js. Stones that come back when a move is made again are lit then.
  show(before = null) {
    this.board.show(this.match ? this.match.position : newGame(this.scene.size), before !== null);
  }

  forget() {
    super.forget();
    this.unseen = null;            // the opponent's move that the teacher hasn't looked at yet
  }

  // --- the computer and the teacher

  // It waits until a stone that has been put on the board again isn't lit any more.
  letComputerPlay() { if (!this.board.isBusy) super.letComputerPlay(); }

  ask() { return this.think(this.match.position, this.match.level); }

  notBefore(since) { return since + PAUSE; }

  // When all is quiet after a move of the opponent, the teacher has a look at it, once. If somebody is clicked before
  // that, he answers first.
  lookForAdvice() {
    const { unseen, match } = this;
    this.unseen = null;
    if (unseen) this.tellHint(this.teacher.lookAt(unseen, match.told));
  }

  // A finger has gone down on a square. If the teacher hasn't looked at the last move by then, it is too late for that.
  touch() { this.unseen = null; }

  // --- the game

  newMatch() { return { position: newGame(this.choice.size, CHILD) }; }

  stateOf({ position }) { return { position }; }

  playMove(place) {
    const { match } = this, isOpponent = !match.two && match.position.player === OPPONENT;
    const move = play(match.position, place);
    this.remember();
    match.moved = true;
    match.position = move.after;
    match.over = move.over;
    this.forget();
    if (isOpponent) this.tell('opponentPuts', { move }); else this.board.put(place, move.player);
    if (match.over) this.end(move);
    else if (match.two) this.tellWhoIsNext();
    else if (!match.expert && isOpponent) this.unseen = move;
    else if (!match.expert) this.tellHint(this.teacher.lookAt(move, match.told));
    this.save();
  }

  end({ after, winner }) {
    const first = winner === null ? [] : rowsOf(after, winner).find(({ length }) => length === ROW).stones;
    if (this.match.two) {
      this.tell(winner === null ? 'drawOfTwo' : winner === CHILD ? 'player1Wins' : 'player2Wins', { first });
    } else if (this.countGame(winner === CHILD)) {
      this.tell('levelDone', { first });
    } else {
      this.tell(winner === null ? 'draw' : winner === CHILD ? 'childWins' : 'opponentWins', { first });
    }
  }

  // --- fingers and the mouse

  // Whether the player whose turn it is can put a stone on this place. null is none.
  mayPut(place) {
    return place !== null && this.isGoing && this.stage !== 'opponent' && mayPlay(this.match.position, place);
  }

  // The opponent's stone, while it is still coming.
  get goal() {
    const all = this.match ? this.match.position.places : [];
    const goal = all.findIndex((player, place) => player !== null && !this.board.shows(place));
    return goal < 0 ? null : goal;
  }

  // A click on a place of the board, or beside it (null), that makes no move.
  reject(place) { this.tellClick(CLICKS[this.stage][place === null ? 'beside' : 'board']); }
}
