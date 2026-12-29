// A game of Mølle: whose turn it is, what can be done, and what is reported to the director. See ../game.js for what it
// has in common with the other games, and hand.js for what fingers do.

import { GameByHand } from '../byhand.js';
import { MOVE, TALK } from '../director.js';
import { CHILD, OPPONENT, hasGame, loadGame } from '../game.js';
import { Board, LEAP, PUT, SLIDE } from './board.js';
import { Hand } from './hand.js';
import { CHOICES, SAVE } from './panel.js';
import { mayLeap, moves, newGame, onBoard, play } from './rules.js';
import { BOARD_TABLES, FIGURES, sceneOf } from './scenes.js';
import { Teacher } from './teacher.js';

const EVENTS = {
  opponentPuts: [20, MOVE], opponentLeaps: [100003, MOVE], opponentSlides: [100004, MOVE],
  childTakes: [100072, MOVE], opponentTakes: [100005, MOVE], playerTakes: [100087, MOVE],
  childsFirstMill: [100034, TALK], childsMill: [100035, TALK],
  opponentsFirstMill: [100049, TALK], opponentsMill: [100050, TALK], playersMill: [100083, TALK],
  allPut: [100002, TALK],
  childWinsByBlocking: [100073, TALK], childWinsByTaking: [100074, TALK],
  opponentWinsByBlocking: [100075, TALK], opponentWinsByTaking: [100076, TALK],
};

// What is reported when a click makes no move, by what is there: a piece on the board, of the player whose turn it is
// (own) or of the other one (other); one in a pile; an empty place; or nothing (beside). If a piece was to go there,
// another one is there already (taken), or it is too far away (far). any is for all that isn't named. The second number
// is for a click of the same kind as the one before.
const CLICKS = {
  before: { any: [9, 10] },
  start: { any: [100001, 100001], beside: [16, 17] },
  opponent: { any: [18, 19] },
  placing: { any: [25, 26], beside: [100008, 100009], pile: [23, 24] },
  moving: {
    any: [25, 26], beside: [100013, 100014], empty: [100015, 100016], far: [100012, 100012], other: [23, 24],
  },
  taking: { any: [100066, 100067], own: [100064, 100065], other: [100068, 100069] },
};
const CLICKS_OF_TWO = {
  placing: { any: [29, 29], beside: [100077, 100077], pile: [100077, 100077] },
  moving: { own: [29, 29], taken: [29, 29], beside: [100078, 100078], empty: [100078, 100078] },
  taking: { any: [100084, 100084], own: [100085, 100085], other: [100089, 100089] },
};

const WAITS = {
  before: [6, 7, 8], start: [13, 14, 15],
  placing: [100006, 100007], moving: [100010, 100011], taking: [100062, 100063],
};

const MOELLE = {
  choice: { level: 1, expert: false, leap: false },
  sceneOf, figures: FIGURES, board: 1005, boardTables: BOARD_TABLES, events: EVENTS, waits: WAITS,
  toolbar: { slab: 16000, light: 15080 }, choices: CHOICES, save: SAVE,
  films: { video: 16500, rules: 16600 }, interview: { comes: 16000, goes: 16001, names: 7000 },
  others: [['IMG ', 15000, 16999], ['IMA ', 15000, 15999]],
};

export const hasMoelle = (data) => hasGame(data, MOELLE);
export const loadMoelle = (data) => loadGame(data, MOELLE);

export class Moelle extends GameByHand {
  get kind() { return MOELLE; }

  prepare() { this.hand = new Hand(this); }

  makeBoard(scene) {
    const from = () => [...new Set(this.moves().map((move) => move.from))];
    return new Board(this, scene, {
      expert: () => this.isExpert,
      movable: () => (this.phase === 'moving' ? from() : []),
      takeable: () => (this.isGoing && this.match.position.takes ? from() : []),
      next: () => (this.match ? this.match.position.player : CHILD),
      pointTo: (button, ms) => this.toolbar.pointTo(button, ms),
      interview: (film) => this.showInterview(film),
    });
  }

  makeTeacher(level) { return new Teacher(this.data, level, this.told, this.interviews); }

  // The board as it is now. Before a game, all pieces are in their piles. before: see ../game.js. One can see how they
  // go there then.
  show(before = null) {
    const position = this.match ? this.match.position : newGame();
    if (before) this.board.goTo(position); else this.board.show(position);
  }

  forget() {
    super.forget();
    // What is still to come after the last move, see lookForAdvice(): the mill that it has made, { player, mill }, and
    // the teacher's look at it, { move, last }.
    this.newMill = this.unseen = null;
  }

  // What is to be done: before, start and opponent as in ../game.js. Otherwise a piece is to be put on the board, to be
  // moved, or to be taken from the other player.
  get phase() {
    const { stage } = this;
    if (stage !== 'child' && stage !== 'two') return stage;
    const { player, takes, left } = this.match.position;
    return takes ? 'taking' : left[player] > 0 ? 'placing' : 'moving';
  }

  get waitsFor() { return this.stage === 'two' ? 'two' : this.phase; }

  // --- the computer and the teacher

  // As long as somebody holds the mouse button or a finger down, the others wait.
  get isHeld() { return this.held !== null || this.hand.isBusy; }

  // Once a move has been shown and all is quiet, everybody hears of the mill that it has made. After that, the teacher
  // has a look at it. So a click on a figure doesn't make them forget it: the answer just comes first.
  lookForAdvice() {
    const { match, newMill, unseen } = this;
    if (this.isHeld) return;
    if (newMill) {
      this.newMill = null;
      this.tellMill(newMill);
    } else if (unseen) {
      this.unseen = null;
      this.tellHint(this.teacher.lookAt(unseen.move, unseen.last, match.told));
    }
  }

  letComputerPlay() { if (!this.isHeld) super.letComputerPlay(); }

  ask() { return this.computer.ask(this.match.position, this.match.level); }

  notBefore(since) { return since + (20 - this.match.level) * 100; }

  isMove(move) { return moves(this.match.position).some(({ from, to }) => from === move?.from && to === move?.to); }

  // --- the game

  newMatch() {
    // mills: whether everybody has heard of the first one of each player. allPut: whether it has been said that all
    // pieces are on the board.
    return { position: newGame(this.choice.leap, CHILD), last: null, mills: [false, false], allPut: false };
  }

  // If a mill is taken back, everybody has heard of the first one all the same.
  stateOf({ position, last, allPut }) { return { position, last, allPut }; }

  moves() { return this.isGoing ? moves(this.match.position) : []; }

  // choice: { from, to }, see rules.js. dropped: whether the piece is there already, because a finger has put it there.
  playMove(choice, dropped = false) {
    const { match } = this, move = play(match.position, choice);
    this.remember();
    match.moved = true;
    match.position = move.after;
    match.over = move.winner !== null;
    this.forget();
    this.startAfresh();
    this.tellMove(move, dropped);
    if (match.over) this.end(move); else this.tellMore(move);
    match.last = { player: move.player, from: move.from, to: move.to };
    this.save();
  }

  tellMove(move, dropped) {
    const { player, from, to, before } = move, { two } = this.match, leaps = mayLeap(before, player);
    if (to === null) {
      const byFigure = !two && player === OPPONENT;
      this.tell(two ? 'playerTakes' : byFigure ? 'opponentTakes' : 'childTakes', { move, byFigure });
    } else if (!two && player === OPPONENT) {
      this.tell(from === null ? 'opponentPuts' : leaps ? 'opponentLeaps' : 'opponentSlides', { move, byFigure: true });
    } else if (!dropped) {
      this.director.say(from === null ? PUT : leaps ? LEAP : SLIDE, MOVE, { move });
    }
  }

  // What there is to say after a move. Its mill and the teacher come later, see lookForAdvice().
  tellMore(move) {
    const { match } = this, { player, mill, after: { left } } = move;
    if (mill) {
      this.newMill = { player, mill };
    } else if (match.two) {
      this.tellWhoIsNext();
    } else if (!match.allPut && left[CHILD] + left[OPPONENT] === 0) {
      match.allPut = true;
      this.tell('allPut');
    }
    if (!match.two && !match.expert) this.unseen = { move, last: match.last };
  }

  tellMill({ player, mill }) {
    const { match } = this, isFirst = !match.mills[player];
    if (match.two) { this.tell('playersMill', { first: mill }); return; }
    match.mills = match.mills.map((had, who) => had || who === player);
    this.save();
    if (player === CHILD) this.tell(isFirst ? 'childsFirstMill' : 'childsMill', { first: mill });
    else this.tell(isFirst ? 'opponentsFirstMill' : 'opponentsMill', { first: mill });
  }

  // The winner is the one who has made the last move.
  end({ player, to, after }) {
    const isChild = player === CHILD, byTaking = to === null && onBoard(after, 1 - player) < 3;
    if (this.match.two) {
      this.tell(isChild ? 'player1Wins' : 'player2Wins');
    } else if (this.countGame(isChild)) {
      this.tell('levelDone');
    } else if (isChild) {
      this.tell(byTaking ? 'childWinsByTaking' : 'childWinsByBlocking');
    } else {
      this.tell(byTaking ? 'opponentWinsByTaking' : 'opponentWinsByBlocking');
    }
  }

  // --- fingers and the mouse

  // What can be done now, for the hand. pieces: those that can be picked up or taken. places: where a piece can go; on
  // the board, that depends on which one it is. takes: whether a piece is to be taken.
  options(piece = null) {
    const { phase, board } = this, all = phase === 'before' || phase === 'opponent' ? [] : this.moves();
    const from = [...new Set(all.map((move) => move.from))];
    if (phase === 'taking') return { pieces: from.map((place) => board.pieceAt(place)), places: [], takes: true };
    const isNew = all.length > 0 && all[0].from === null;
    const { player, takes = false } = this.match ? this.match.position : {};
    return {
      pieces: isNew ? board.pileOf(player) : from.map((place) => board.pieceAt(place)),
      places: all.filter((move) => isNew || (piece && move.from === piece.at)).map(({ to }) => to),
      takes,
    };
  }

  // Pieces that can be taken are lit until the next click.
  press(x, y, slack) {
    if (!this.panel) this.board.dim();
    super.press(x, y, slack);
  }

  get goal() {
    const { last } = this.match || {};
    return last && last.to !== null && !this.board.shows(last.to) ? last.to : null;
  }

  // A click on the board, or a piece that has been put down there, that makes no move. target: what is there, see
  // hand.js. piece: the one that was to go there, or null. After that, the teacher says nothing about the last move.
  reject(target, piece) {
    const { match, phase, isGoing } = this, player = isGoing ? match.position.player : null;
    const what = !target ? 'beside' : !target.piece ? (piece ? 'far' : 'empty') : piece ? 'taken'
      : target.place === null ? 'pile' : target.piece.player === player ? 'own' : 'other';
    const answers = (this.stage === 'two' ? CLICKS_OF_TWO : CLICKS)[phase], numbers = answers[what] || answers.any;
    this.unseen = null;
    if (numbers) this.tellClick(numbers);
  }
}
