// What the games have in common: a board with figures behind it, the choices before a game, taking moves back, the
// levels, and what is kept for the next time. Everything that happens is reported to the director, who lets the
// figures and the board show it. The rest is in game.js of each game.

import { ANSWER, Director, MOVE, TALK, readSigns, readSteps } from './director.js';
import { Figure, Habits, animationsOf } from './figure.js';
import { Noises } from './noises.js';
import { ADVICE, ChoicePanel, LEVELS, Panel } from './panels.js';
import { Toolbar } from './toolbar.js';

// The players. In a game for two, the child is player 1.
export const CHILD = 0, OPPONENT = 1;

// The events that the tables in the game's data know for all games: their numbers, and how they are treated (see
// director.js). Each game has some more.
const EVENTS = {
  noGame: [1, TALK], childsTurn: [2, TALK], opponentsTurn: [3, ANSWER], greetTwo: [4, TALK],
  setUp: [11, MOVE], greeting: [12, TALK], opponentStarts: [43, MOVE],
  player1Next: [47, MOVE], player2Next: [46, MOVE],            // to the tables: the turn of the other one is over
  childWins: [33, TALK], opponentWins: [34, TALK], draw: [35, TALK], levelDone: [36, TALK],
  player1Wins: [37, TALK], player2Wins: [38, TALK], drawOfTwo: [39, TALK],
  leaveGame: [40, TALK], leave: [41, TALK],
};
const CLICKS_ON_FIGURES = { opponent: 48, teacher: 49 };       // before a game

// Another click on the same spot within so many ms is the second half of a double click. spot: how many pixels it may
// be off, besides what a finger may be off.
const TWICE = { ms: 500, spot: 4 };

// What a game needs from the data file: all tables, the animations of its figures with their pictures and sounds,
// and its other pictures and sounds. kind: { figures, choices, others: [[type, first number, last number]],
// animations }.
const TABLES = ['PAL ', 'TER ', 'TLP ', 'TTR ', 'TRR ', 'TRC ', 'TCR ', 'teb '];

// Whether the data file has the game in it. (Other CDs from Edmark have a file of the same kind.)
export function hasGame(data, { figures, others }) {
  return Object.values(figures).every(({ animations }) => data.has('TLP ', animations))
    && others.every(([type, first]) => data.has(type, first));
}

// Loads all that a game needs, so that nothing has to wait for it later.
export async function loadGame(data, { figures, choices, others, animations = [] }) {
  await data.loadEntries(TABLES.flatMap((type) => data.numbers(type).map((number) => type + number)));
  const all = [...animations, ...Object.values(figures).flatMap((figure) => animationsOf(data, figure))];
  await data.loadEntries(all.map((number) => 'ANIM' + number));
  const ofPanel = [ADVICE, choices.click].map((number) => ['IMA ', number, number]);
  const besides = [...others, ...ofPanel].flatMap(([type, first, last]) => data.numbers(type)
    .filter((number) => number >= first && number <= last).map((number) => type + number));
  await data.loadEntries([...besides, ...all.flatMap((number) => data.usedBy(number))]);
}

// A game has to say what it is made of: kind, with
//   choice: what is chosen before anybody has chosen anything, { level, expert, ... }
//   sceneOf(level, choice), figures: see scenes.js of each game
//   board, boardTables: the first digits of the board's behaviours, and the first of its tables (one for each level)
//   events: like EVENTS above
//   waits: if nothing happens for a while, somebody says something: { stage: [[ms, event], ...] }, by the time since
//     the last touch. The last one comes again and again, after waitAgain ms.
//   toolbar, choices, save: what the toolbar and the panels look like
// Besides, these methods: makeBoard(scene), makeTeacher(level) (see hints.js), newMatch(), show(before),
// stateOf(match), ask(), notBefore(since), playMove(move), targetOnBoard(x, y, slack) and clickPlace(name). show() lets
// the board show the match. before: the state that it shows until now, if a move is taken back or made again. One may
// see that, but the board has to agree with the match at once. Without it, everything is where it belongs.
export class Game {
  // think(...): promises the computer's move, see think.js. memory: { load(), save(value) }. leave(): goes back to
  // where the game has been chosen. showRules(): opens the page with the rules. told: how often each hint has come
  // since the page was opened, and what is said only once: choices, about what can be chosen, and in Kalaha tag. The
  // game goes on with it.
  constructor({ data, clock, sound, think, memory, leave, showRules, told = {} }) {
    Object.assign(this, { data, clock, sound, think, memory, goBack: leave, showRules, told });
    const { choice, results, match } = memory.load() || {};
    this.choice = { ...this.kind.choice, ...choice };
    this.results = results || { level: 1, games: 0 };
    this.match = match && !match.over ? { told: {}, ...match } : null;        // the first version kept no told
    // A game whose level has been completed only goes on if its last move was taken back. It does so at the next level.
    if (this.match && this.match.levelDone) this.match.level = this.choice.level;
    this.toolbar = new Toolbar(this, (button) => this.may(button), this.kind.toolbar);
    this.panel = null;
    this.held = null;            // what is being pressed: { target, on }
    this.onPanel = null;         // where a panel has been pressed last, and when
    this.welcoming = false;      // while somebody says hello: then the choices come, see begin()
    this.leaving = false;        // while somebody says goodbye
    this.prepare();
    this.forget();
    this.enter(this.match ? this.match.level : this.choice.level);
    this.show();
  }

  prepare() {}

  // Goes on with the game that was saved. If there is none, somebody says hello first, and then one can choose.
  begin() {
    const { match } = this;
    if (!match) {
      this.tell('noGame');
      this.welcoming = true;
    } else if (match.two) {
      this.tell('greetTwo');
      this.tellWhoIsNext(TALK);
    } else {
      this.tell(match.position.player === CHILD ? 'childsTurn' : 'opponentsTurn');
    }
  }

  // Prepares the scene of a level. The figures go on with what they do if it is the same as before.
  enter(level) {
    const { data, clock, sound, kind } = this, scene = kind.sceneOf(level, this.match || this.choice);
    if (this.director) this.director.hush();
    if (scene !== this.scene) {
      this.stop();
      this.scene = scene;
      this.figures = new Map(scene.figures
        .map((place) => [place.kind, new Figure(this, place, kind.figures[place.kind])]));
      this.board = this.makeBoard(scene);
      const may = (loud) => this.director.allows(loud);
      this.others = [...this.figures.values()].map((figure) => new Habits(clock, figure, may));
      this.others.push(new Noises(clock, sound, scene.noises));
    }
    const actors = { [kind.board]: this.board }, tables = [kind.boardTables + level - 1];
    for (const [name, figure] of this.figures) {
      actors[kind.figures[name].behaviours] = figure;
      tables.push(kind.figures[name].tables + level - 1);
    }
    const signs = readSigns(data, kind.figures[scene.teacher].tables + level - 1);
    this.director = new Director(clock, readSteps(data, tables), actors, () => this.isExpert, signs);
    this.teacher = this.makeTeacher(level);
  }

  // Ends what goes on by itself.
  stop() {
    if (this.director) this.director.hush();
    for (const other of this.others || []) other.stop();
    this.others = [];
  }

  get isGoing() { return this.match !== null && !this.match.over; }

  get isExpert() { return this.match ? this.match.expert : this.choice.expert; }

  // before: no game goes on. start: nobody has made a move yet, not even one that has been taken back. child, opponent:
  // whose turn it is. two: two players.
  get stage() {
    const { match } = this;
    if (!this.isGoing) return 'before';
    if (match.two) return 'two';
    if (match.position.player === OPPONENT) return 'opponent';
    return match.moved ? 'child' : 'start';
  }

  // --- as time goes by

  // Lets ms milliseconds pass. While a panel is open, everything stands still.
  tick(ms) {
    if (this.panel) return;
    this.clock.advance(ms);
    this.director.tick();
    if (!this.director.idle || (this.isAtDoor && [...this.figures.values()].some(({ speaks }) => speaks))) return;
    if (this.leaving) { this.leave(); return; }
    if (this.welcoming) { this.openChoices(); return; }
    this.lookForAdvice();
    if (this.stage === 'opponent' && this.director.idle && !this.isAnybodyBusy) this.letComputerPlay();
    this.wait(ms);
  }

  // Whether one of the figures does something of its own accord, such as blinking.
  get isAnybodyBusy() { return [...this.figures.values()].some(({ busy }) => busy); }

  // It waits for a while after everything has become quiet, and moves as soon as it is quiet again after that. A click
  // on a figure makes no difference to that while, but after one on the board (see tellClick) it begins again.
  letComputerPlay() {
    const { clock } = this;
    if (!this.thought) {
      const thought = this.thought = { since: null, move: null };
      this.ask().then((move) => { thought.move = move; });
    }
    const { thought } = this;
    if (thought.since === null) thought.since = clock.now;
    if (thought.move !== null && clock.now >= this.notBefore(thought.since)) this.playMove(thought.move);
  }

  // When all is quiet: what the teacher has to say about the position on the board. The computer waits for that.
  lookForAdvice() {}

  // If nothing happens for a while, somebody says something.
  wait(ms) {
    const waits = this.kind.waits[this.waitsFor] || [];
    this.quiet += ms;
    if (this.waited < waits.length && this.quiet >= waits[this.waited][0]) {
      this.director.post(waits[this.waited][1], TALK);
      this.waited++;
      if (this.waited === waits.length) {
        this.waited--;
        this.quiet = waits[this.waited][0] - this.kind.waitAgain;
      }
    }
  }

  get waitsFor() { return this.stage; }

  // Everything that belongs to the position on the board.
  forget() {
    if (this.director) this.director.forget();
    this.thought = null;           // of the computer
    this.lastClick = null;
    this.quiet = 0;
    this.waited = 0;
  }

  // --- the game

  start(two) {
    const { choice } = this, { level } = choice;
    // told: how often each hint has come in this game.
    this.match = {
      ...choice, two, ...this.newMatch(), told: {}, moved: false, over: false, levelDone: false, past: [], future: [],
    };
    if (this.results.level !== level) this.results = { level, games: 0 };
    this.forget();
    this.enter(level);
    this.tell('setUp', choice);
    if (two) this.tellWhoIsNext(); else this.tell('greeting');
    this.save();
  }

  // Keeps the state before a move, so that the move can be taken back. What the computer does goes back together with
  // the child's move before it. If it has begun, its first move goes back alone, and then it makes another one.
  remember() {
    const { match } = this;
    if (this.stage === 'opponent' && match.past.length) return;
    match.past.push(this.stateNow());
    match.future = [];
  }

  // What one can come back to. won: see countGame().
  stateNow() {
    const { match } = this, { over, won } = match;
    return { ...this.stateOf(match), over, won };
  }

  tellWhoIsNext(priority = MOVE) {
    const [event] = EVENTS[this.match.position.player === CHILD ? 'player1Next' : 'player2Next'];
    this.director.post(event, priority);
  }

  // Counts a game against the computer. won: whether the child has won it. Returns whether that completes the level:
  // the child has won two games in a row, or the last one and the one before the one before. That happens only once in
  // a game. If its end is taken back then, it doesn't matter any more how it ends.
  countGame(won) {
    const { match, results } = this;
    match.won = won;
    if (match.levelDone) return false;
    results.games = (results.games << 1 | (won ? 1 : 0)) & 0b111;
    match.levelDone = (results.games === 0b011 || results.games === 0b101) && match.level < LEVELS.length;
    if (match.levelDone) {
      this.choice.level = match.level + 1;
      this.results = { level: match.level + 1, games: 0 };
    }
    return match.levelDone;
  }

  // Takes the last move back, together with what the computer has done after it, or plays it again. One can do that at
  // the end of a game, too. The game doesn't count then until it is over again. If the last move is played again, it
  // does, but nobody says who has won.
  stepTo(from, to) {
    const { match } = this, before = this.stateNow(), counts = !match.two;
    if (counts && match.over && !match.levelDone) this.results.games >>= 1;
    to.push(before);
    // Earlier versions kept no over, because no game was over then. But they kept that nobody had moved.
    Object.assign(match, { over: false }, from.pop(), { moved: true });
    if (counts && match.over) this.countGame(match.won);
    this.director.hush();
    this.forget();
    this.show(before);
    const isNew = before.over || match.position.player !== before.position.player;
    if (match.two && !match.over && isNew) this.tellWhoIsNext();
    this.save();
  }

  tell(name, details) { this.director.post(...(this.kind.events[name] || EVENTS[name]), details); }

  // Lets the teacher say what she has found (see hints.js), if that isn't null. Each step with a mark in the tables
  // counts for the limits: her sign, and with every click on her, what she says and mostly the light on the board, too.
  // So a hint that somebody has asked for comes less often.
  tellHint(hint) {
    if (!hint) return;
    const { event, first, second } = hint, { teacher, match: { told } } = this;
    this.director.post(event, TALK, { first, second, counted: () => teacher.has(event, told) });
  }

  save() {
    const { choice, results, match } = this;
    this.memory.save({ choice, results, match });
  }

  // Goes back, and nothing is heard of the game any more.
  leave() {
    this.stop();
    this.sound.silence();
    this.goBack();
  }

  // --- fingers, mouse and keys

  // A finger or the mouse button goes down at a point of the picture, moves, and goes up again. What counts is where
  // it goes down, and that it is still there when it goes up. slack: how far off a finger may be, in pixels of the
  // picture. The mouse is exact.
  press(x, y, slack = 0) {
    this.quiet = this.waited = 0;
    if (this.panel) {
      this.panel.press(x, y);
      this.onPanel = { x, y, at: this.clock.now };
      return;
    }
    const on = !this.isSecondHalf(x, y, slack);
    this.held = { target: on ? this.targetAt(x, y, slack) : {}, on, slack };
    this.showPressed();
  }

  // Whether that is only the rest of a double click on a button that has closed a panel. It means nothing on the board.
  isSecondHalf(x, y, slack) {
    const { onPanel: first, clock } = this;
    return first !== null && clock.now - first.at < TWICE.ms
      && Math.hypot(x - first.x, y - first.y) <= TWICE.spot + slack;
  }

  move(x, y) {
    if (this.panel) { this.panel.move(x, y); return; }
    if (!this.held) return;
    const { target, slack } = this.held, { kind, name } = this.targetAt(x, y, slack);
    this.held.on = kind === target.kind && name === target.name;
    this.showPressed();
  }

  release() {
    if (this.panel) { this.choose(this.panel.release()); return; }
    const { held } = this;
    this.cancel();
    if (held && held.on) this.click(held.target);
  }

  // The mouse moves while no button is down.
  hover() {}

  cancel() {
    if (this.panel) this.panel.release();
    this.held = null;
    this.showPressed();
  }

  showPressed() {
    const { kind, name } = this.held && this.held.on ? this.held.target : {};
    this.toolbar.pressed = kind === 'button' ? name : null;
  }

  // What is at a point of the picture: { kind, name }.
  targetAt(x, y, slack = 0) {
    const { toolbar } = this, button = toolbar.at(x, y);
    if (button) return { kind: 'button', name: button };
    return toolbar.covers(x, y) ? { kind: 'toolbar' } : this.targetOnBoard(x, y, slack);
  }

  // The figure there, or undefined. Those in front come first.
  figureAt(x, y) {
    const found = [...this.figures].reverse().find(([, figure]) => figure.covers(x, y));
    return found && found[0];
  }

  may(button) {
    if (this.panel && this.panel.choice) return false;
    switch (button) {
      case 'video': return false;                    // the history videos aren't part of this version
      case 'back': return this.match !== null && this.match.past.length > 0;
      case 'forward': return this.match !== null && this.match.future.length > 0;
      default: return true;
    }
  }

  // Whether somebody says hello or goodbye. Then, a click on the board or on a figure only ends that.
  get isAtDoor() { return this.welcoming || this.leaving; }

  click({ kind, name }) {
    if (this.leaving) this.leave();
    else if (kind === 'button') this.use(name);
    else if (this.welcoming) this.openChoices();
    else if (this.director.moving) return;                    // somebody has moved while the button was down
    else if (kind === 'place') this.clickPlace(name);
    else if (kind === 'figure') this.clickFigure(name);
  }

  // Reports a click that makes no move. The second number is for a click of the same kind as the one before.
  tellClick([first, again]) {
    this.director.post(this.lastClick === first ? again : first, ANSWER);
    this.lastClick = first;
    if (this.thought) this.thought.since = null;
  }

  clickFigure(name) {
    const { stage, scene, director } = this, isTeacher = name === scene.teacher;
    if (stage === 'before') {
      director.post(CLICKS_ON_FIGURES[isTeacher ? 'teacher' : 'opponent'], ANSWER);
    } else if (stage === 'start' && !isTeacher) {
      this.match.position = { ...this.match.position, player: OPPONENT };
      this.match.moved = true;
      this.forget();
      this.tell('opponentStarts');
      this.save();
    } else {
      director.ask(this.figures.get(name));
    }
  }

  // Keys from 1 to 9.
  playByKey() {}

  // A button of the toolbar.
  use(button) {
    const { match, kind } = this;
    switch (button) {
      case 'leave':
        if (this.isGoing && match.moved) { this.open(new Panel(this, kind.save)); break; }
        this.match = null;               // nobody has made a move, so there is nothing to keep
        this.save();
        this.sayGoodbye('leave');
        break;
      case 'rules':
        if (this.welcoming) this.finish();
        this.showRules();
        break;
      case 'back': this.stepTo(match.past, match.future); break;
      case 'forward': this.stepTo(match.future, match.past); break;
      case 'play': this.openChoices(); break;
    }
  }

  openChoices() {
    const { told } = this, panel = new ChoicePanel(this, this.kind.choices, { ...this.choice });
    this.open(panel);
    if (told.choices) return;
    told.choices = 1;                                         // the first time since the page was opened
    panel.advise();
  }

  open(panel) {
    this.cancel();                     // it can come by itself while a finger is down
    this.finish();
    this.welcoming = false;
    this.panel = panel;
  }

  // Ends whatever goes on, even a blink. Nobody goes on talking afterwards.
  finish() {
    this.director.hush();
    for (const one of [this.board, ...this.figures.values()]) one.finish();
  }

  closePanel() {
    if (this.panel) this.panel.hush();
    this.panel = null;
  }

  // A button of the panel.
  choose(button) {
    const { choice } = this.panel;
    if (!button) return;
    this.closePanel();
    if (button === 'cancel') return;
    if (choice) {
      this.choice = choice;
      this.start(button === 'two');
    } else {
      if (button === 'discard') { this.match = null; this.save(); }
      this.sayGoodbye('leaveGame');
    }
  }

  sayGoodbye(event) {
    this.finish();
    this.tell(event);
    this.welcoming = false;
    this.leaving = true;
  }

  // --- what it looks like

  get background() { return this.scene.background; }

  parts() {
    return [
      ...this.board.back(), ...[...this.figures.values()].flatMap((figure) => figure.parts()), ...this.board.front(),
      ...this.toolbar.parts(), ...(this.panel ? this.panel.parts() : []),
    ];
  }
}
