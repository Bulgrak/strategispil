// A game of Kalaha: whose turn it is, what a click means, and what is reported to the director. See game.js for what
// it has in common with the other games.

import { MOVE, TALK } from '../director.js';
import { CHILD, Game, OPPONENT, hasGame, loadGame } from '../game.js';
import { Board } from './board.js';
import { COUNTER_ANIMATIONS, TAG } from './counter.js';
import { CHOICES, SAVE } from './panel.js';
import { HOLES, isStore, newGame, opposite, ownerOf, play, playAll, playable, totals } from './rules.js';
import { BOARD_TABLES, FIGURES, sceneOf } from './scenes.js';
import { Teacher } from './teacher.js';

const EVENTS = {
  childMoves: [300009, MOVE], opponentMoves: [20, MOVE], player1Moves: [31, MOVE], player2Moves: [32, MOVE],
  firstCapture: [300010, MOVE], childCaptures: [300011, MOVE], opponentCaptures: [300015, MOVE],
  playerCaptures: [300050, MOVE],
  firstBonus: [300012, TALK], childsBonus: [300013, TALK], opponentsBonus: [300016, TALK],
  playersBonus: [300051, TALK],
  childsRun: [300014, TALK], opponentsRun: [300017, TALK],
  childOut: [300019, MOVE], opponentOut: [300018, MOVE], player1Out: [300052, MOVE], player2Out: [300053, MOVE],
};

// Clicks that don't make a move: beside the holes, on the other's side, on the own store, on an empty hole. The
// second number is for a click of the same kind as the one before.
const CLICKS = {
  before: { beside: [9, 10], across: [9, 10], store: [9, 10], empty: [9, 10] },
  start: { beside: [16, 17], across: [300001, 300002], store: [300003, 300004], empty: [300005, 300006] },
  child: { beside: [21, 22], across: [23, 24], store: [300007, 300008], empty: [300005, 300006] },
  opponent: { beside: [18, 19], across: [18, 19], store: [18, 19], empty: [18, 19] },
  two: { beside: [30, 30], across: [300048, 300048], store: [300047, 300047], empty: [300049, 300049] },
};

const WAITS = {
  before: [[40000, 6], [80000, 7], [120000, 8]],
  start: [[40000, 13], [80000, 14], [120000, 15]],
  child: [[40000, 27], [80000, 28]],
};

const THINKING = { beginner: 900, expert: 400 };      // ms that the computer thinks at least, so that one can follow
const NEAR = 10;                                      // how far beside a hole a click still counts
const REST = 500;                                     // after so many ms, a finger on a hole only counts its stones
const ABOUT_THE_TAG = 22030;                          // what one hears when the display is opened for the first time

const KALAHA = {
  choice: { level: 1, each: 3, expert: false },
  sceneOf, figures: FIGURES, board: 1205, boardTables: BOARD_TABLES, events: EVENTS, waits: WAITS, waitAgain: 40000,
  toolbar: { slab: 23000, light: 22190 }, choices: CHOICES, save: SAVE,
  others: [['IMG ', 22000, 23999], ['IMG ', TAG.picture, TAG.picture], ['IMA ', 22000, 22099]],
  animations: COUNTER_ANIMATIONS,
};

export const hasKalaha = (data) => hasGame(data, KALAHA);
export const loadKalaha = (data) => loadGame(data, KALAHA);

export class Kalaha extends Game {
  get kind() { return KALAHA; }

  makeBoard(scene) {
    return new Board(this, scene, {
      expert: () => this.isExpert,
      playable: () => (this.isGoing ? playable(this.match.position) : []),
      pointTo: (button, ms) => this.toolbar.pointTo(button, ms),
    });
  }

  makeTeacher(level) { return new Teacher(this.data, level, this.told); }

  // The board as it is now. Before a game, all stones are in the stores. before: see ../game.js. The stones fly then.
  show(before = null) {
    const { board, match } = this;
    if (!match) { board.gather(this.choice.each); return; }
    const isBack = match.future.includes(before), [earlier, later] = isBack ? [match, before] : [before, match];
    const moves = before && playAll(earlier.position, later.made || [], later.position.stones);
    if (!moves) board.show(match.position.stones, match.each, match.over);
    else if (isBack) board.takeBack(moves);
    else board.makeAgain(moves);
  }

  forget() {
    super.forget();
    this.unseen = null;            // the last move, if the teacher is still to have a look at it: see lookForAdvice()
  }

  // --- the computer and the teacher

  ask() { return this.think(this.match.position, this.match.level, this.match.each); }

  notBefore(since) { return since + (this.match.expert ? THINKING.expert : THINKING.beginner); }

  // It waits until all stones are where they belong, if a move has been made again.
  letComputerPlay() { if (!this.board.isReplaying) super.letComputerPlay(); }

  // When a move has passed the turn to the other player, and all is quiet, the teacher has a look at it, once: at the
  // child's move, or at what the child could do now. If she has something to say, she makes a sign, and says it when she
  // is clicked. She doesn't at the start, before another turn of the same player, or when a move has been taken back.
  lookForAdvice() {
    const { match, teacher, unseen } = this;
    if (!unseen) return;
    this.unseen = null;
    this.tellHint(this.stage === 'child' ? teacher.before(unseen.now, match.told) : teacher.after(unseen, match.told));
  }

  // --- the game

  // made: the holes that have been played since the last state that one can go back to. (Games that were saved by the
  // first versions don't have it. In those, all stones are where they belong at once when a move is taken back.)
  // captured, bonus: whether everybody has heard of the child's first capture, and its first other turn.
  newMatch() {
    return {
      position: newGame(this.choice.each, CHILD), made: [], inARow: 0, again: false, captured: false, bonus: false,
    };
  }

  // If the first capture is taken back, everybody has heard of it all the same.
  stateOf({ position, made, inARow, again }) { return { position, made, inARow, again }; }

  playMove(hole) {
    const { match } = this, { position } = match, isChild = position.player === CHILD, move = play(position, hole);
    this.remember();
    match.made = [...(isChild || match.two ? [] : match.made || []), hole];
    match.inARow = match.again ? match.inARow + 1 : 1;
    match.again = move.again;
    match.moved = true;
    match.position = move.after;
    match.over = move.empty !== null;
    this.forget();
    if (match.two) this.tellMoveOfTwo(move, isChild); else this.tellMove(move, isChild);
    if (match.over) this.end(move);
    else if (!move.again && !match.two && !match.expert) {
      this.unseen = { before: position.stones, now: move.after.stones, move, inARow: match.inARow };
    }
    this.save();
  }

  tellMove(move, isChild) {
    const { match } = this, { inARow } = match;
    this.tell(isChild ? 'childMoves' : 'opponentMoves', { move, choice: opposite(move.hole) });
    if (move.capture) {
      this.tell(!isChild ? 'opponentCaptures' : match.captured ? 'childCaptures' : 'firstCapture', { move });
      if (isChild) match.captured = true;
    }
    if (match.over) return;
    if (move.again) {
      this.tell(!isChild ? 'opponentsBonus' : match.bonus ? 'childsBonus' : 'firstBonus', { move });
      if (isChild) match.bonus = true;
      if (inARow === 3) this.tell(isChild ? 'childsRun' : 'opponentsRun', { move });
    }
  }

  tellMoveOfTwo(move, isFirst) {
    this.tell(isFirst ? 'player1Moves' : 'player2Moves', { move });
    if (move.capture) this.tell('playerCaptures', { move });
    if (this.match.over) return;
    if (move.again) this.tell('playersBonus', { move }); else this.tellWhoIsNext();
  }

  end({ after, empty }) {
    const [own, other] = totals(after);
    if (this.match.two) {
      this.tell(empty === CHILD ? 'player1Out' : 'player2Out');
      this.tell(own > other ? 'player1Wins' : own < other ? 'player2Wins' : 'drawOfTwo');
      return;
    }
    this.tell(empty === CHILD ? 'childOut' : 'opponentOut');
    const isDone = this.countGame(own > other);
    this.tell(isDone ? 'levelDone' : own > other ? 'childWins' : own < other ? 'opponentWins' : 'draw');
  }

  // --- fingers, mouse and keys

  press(x, y, slack = 0) {
    super.press(x, y, slack);
    this.follow(x, y, slack);
    const { held } = this;
    if (!held) return;
    held.since = this.clock.now;
    if (!this.mayPlay(held.target.name)) this.justCount();
  }

  move(x, y) {
    super.move(x, y);
    const { held } = this;
    this.follow(x, y, held ? held.slack : 0);
    if (held && !held.on) this.justCount();
  }

  hover(x, y) { this.follow(x, y, 0); }

  tick(ms) {
    super.tick(ms);
    const { held, clock } = this;
    if (held && clock.now - held.since >= REST) this.justCount();
  }

  // The display on the right shows how many stones are where the mouse is, or where a finger was last.
  follow(x, y, slack) {
    if (this.panel) return;
    const { board } = this, { kind, name } = this.targetAt(x, y, slack);
    board.counter.place = kind === 'place' && (slack || board.at(x, y) !== null) ? name : null;
  }

  // The mouse can point to a hole without a click, but a finger can't. So while the display is open, a finger on a hole
  // or a store only counts, and nothing happens when it is lifted. Just a quick tap still plays a hole.
  justCount() {
    const { held, board: { counter } } = this, { target: { kind, name }, slack } = held;
    if (!slack || !counter.follows || this.isAtDoor || kind !== 'place' || name === null) return;
    Object.assign(held, { target: {}, on: false });
    this.showPressed();
  }

  showPressed() {
    super.showPressed();
    const { kind, name } = this.held && this.held.on ? this.held.target : {};
    this.board.pressed = kind === 'place' && this.mayPlay(name) ? name : null;
  }

  targetOnBoard(x, y, slack) {
    const { board } = this;
    if (board.counter.covers(x, y)) return { kind: 'counter' };
    const place = board.at(x, y);
    if (place !== null) return { kind: 'place', name: place };
    const figure = this.figureAt(x, y);
    if (figure) return { kind: 'figure', name: figure };
    const near = board.at(x, y, NEAR);                          // null: beside all of them
    if (near === null && board.counter.covers(x, y, slack)) return { kind: 'counter' };
    return { kind: 'place', name: near };
  }

  // Whether the mouse pointer should show that a click does something.
  invites(x, y) {
    if (this.panel) return this.panel.invites(x, y);
    const { kind, name } = this.targetAt(x, y);
    return kind === 'button' || kind === 'figure' || (kind === 'counter' && !this.board.counter.totals)
      || (kind === 'place' && this.mayPlay(name));
  }

  // Nobody can make a move before everything on the board is where it belongs, or when the game has been saved.
  mayPlay(place) {
    return this.isGoing && !this.leaving && this.stage !== 'opponent' && !this.director.moving
      && playable(this.match.position).includes(place);
  }

  click(target) {
    const { board, director } = this, { kind, name } = target;
    if (kind === 'counter' && !this.isAtDoor) { this.clickCounter(); return; }
    // While a move is taken back or made again, a click ends that, and one beside everything does nothing else.
    if (board.isReplaying && (kind === 'place' || kind === 'figure')) {
      director.hush();
      board.finish();
      if (name === null) return;
    }
    super.click(target);
  }

  // Everybody is quiet then, and all stones are in their place. But the teacher still has her look at the last move.
  clickCounter() {
    const { board, told, sound } = this, { counter } = board;
    this.director.hush();
    board.finish();
    counter.toggle();
    if (!counter.follows || told.tag) return;
    told.tag = 1;                                              // the first time since the page was opened
    sound.play(ABOUT_THE_TAG);
  }

  // place: a hole, a store, or null.
  clickPlace(place) {
    const { stage } = this;
    // Whatever somebody still says or shows, the move begins at once.
    if (this.mayPlay(place)) { this.director.hush(); this.playMove(place); return; }
    if (place !== null) this.unseen = null;        // after that, the teacher says nothing about the last move
    // While somebody talks and the computer waits for its turn, a click only ends the talk.
    if (stage === 'opponent' && !this.director.idle) { this.director.hush(); return; }
    const own = this.isGoing && place !== null && ownerOf(place) === this.match.position.player;
    this.tellClick(CLICKS[stage][place === null ? 'beside' : !own ? 'across' : isStore(place) ? 'store' : 'empty']);
  }

  // The keys 1 to 6 are the holes from left to right.
  playByKey(number) {
    if (this.panel || !this.isGoing) return;
    const { player } = this.match.position, holes = HOLES[player];
    const hole = holes[player === CHILD ? number - 1 : holes.length - number];
    if (this.mayPlay(hole)) this.click({ kind: 'place', name: hole });
  }
}
