// What the games have in common: a board with figures behind it, the choices before a game, taking moves back, the
// levels, and what is kept for the next time. Everything that happens is reported to the director, who lets the
// figures and the board show it. The rest is in game.js of each game.

import { ANSWER, Director, MOVE, TALK, readSigns, readSteps } from './director.js';
import { Figure, Habits, animationsOf } from './figure.js';
import { Film } from './film.js';
import { Films } from './films.js';
import { Interview, Interviews } from './interview.js';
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

const WAIT = 40000;            // ms: when nothing has happened for so long, somebody says something, and then again
const BREAK = 180000;          // ms: when nobody has touched anything for so long, everything stands still
// ms: how often one looks at the game if nothing is due, while the computer thinks, and otherwise. See rest below.
const OFTEN = 100, SELDOM = 1000;
// ms: no computer player thinks that long, not even on a slow phone (see PATIENCE in moelle/computer.js). So something
// is wrong with what is beside the page, and it has to think itself.
const LONGEST = 45000;

const TOO_LATE = 300;          // ms: whoever wants to end a film may press so long after it has come to its end

// Whether two presses are a double click: the second one is on the same spot, within so many ms. spot: how many pixels
// it may be off, besides what a finger may be off (slack). one, other: { x, y, at }, see press().
const TWICE = { ms: 500, spot: 4 };
export const isTwice = (one, other, slack) => other.at - one.at < TWICE.ms
  && Math.hypot(other.x - one.x, other.y - one.y) <= TWICE.spot + slack;

// What a game needs from the data file: all tables, the animations of its figures with their pictures and sounds,
// and its other pictures and sounds. kind: { figures, choices, others: [[type, first number, last number]],
// animations, interview }.
const TABLES = ['PAL ', 'TER ', 'TLP ', 'TTR ', 'TRR ', 'TRC ', 'TCR ', 'teb ', 'vib '];

// Whether the data file has the game in it. (Other CDs from Edmark have a file of the same kind.)
export function hasGame(data, { figures, others }) {
  return Object.values(figures).every(({ animations }) => data.has('TLP ', animations))
    && others.every(([type, first]) => data.has(type, first));
}

// Loads all that a game needs, so that nothing has to wait for it later.
export async function loadGame(data, { figures, choices, others, animations = [], interview }) {
  const { comes, goes, names } = interview, ofFigures = (figure) => animationsOf(data, figure);
  await data.loadEntries(TABLES.flatMap((type) => data.numbers(type).map((number) => type + number)));
  const all = [comes, goes, ...animations, ...Object.values(figures).flatMap(ofFigures)];
  await data.loadEntries(all.map((number) => 'ANIM' + number));
  const more = [['IMG ', names, names + 15], ...[ADVICE, choices.click].map((number) => ['IMA ', number, number])];
  const besides = [...others, ...more].flatMap(([type, first, last]) => data.numbers(type)
    .filter((number) => number >= first && number <= last).map((number) => type + number));
  await data.loadEntries([...besides, ...all.flatMap((number) => data.usedBy(number))]);
}

// A game has to say what it is made of: kind, with
//   choice: what is chosen before anybody has chosen anything, { level, expert, ... }
//   sceneOf(level, choice), figures: see scenes.js of each game
//   others, animations: what it needs besides those of its figures, see loadGame()
//   board, boardTables: the first digits of the board's behaviours, and the first of its tables (one for each level)
//   events: like EVENTS above
//   waits: if nothing happens for a while, somebody says something: { stage: [event, ...] }. The last one comes again
//     and again.
//   toolbar, choices, save: what the toolbar and the panels look like
//   films: the numbers of those that two of the toolbar's buttons show: { video: its history, rules: how to play it }
//   interview: what the interviews look like, see interview.js
//
// Besides, these methods:
//   makeBoard(scene): the board. The director lets it do things (see director.js). back() and front() are the parts of
//     its picture behind the figures and in front of them. isBusy: something is on its way there, and the computer
//     waits for that. isMoving: at any moment, there may be something new to see.
//   makeTeacher(level): see hints.js
//   show(before): lets the board show the match. before: the state that it shows until now, if a move is taken back or
//     made again. One may see that, but the board has to agree with the match at once. Without it, everything is where
//     it belongs.
//   ask(), notBefore(since): promises the computer's move, and tells when it may be made if everything has been quiet
//     since then. isMove(move): whether the rules allow it. playMove(move) makes a move, no matter whose.
//   targetOnBoard(x, y, slack): what is there, { kind, name }. If that is a 'place', a click on it calls
//     clickPlace(name). invites(x, y): whether the pointer of the mouse should show that one can click there.
//   newMatch(), stateOf(match): what the game adds to a match, and to the states that one can go back to
//
// What is kept for the next time, { choice, results, match }:
//   choice: what has been chosen last. results: { level, games }, how the last games have ended, see countGame()
//   match: null, or the game that goes on, with all that has been chosen for it, and
//     two: whether it is one for two players. told: how often each hint has come in it
//     moved: whether anybody has made a move. over, won: whether it is over, and whether the child has won it
//     levelDone: whether that has completed the level
//     past, future: the states that one can go back to, and those after that, see stateNow()
//     position: see rules.js of each game. The rest is described at newMatch()
// Another version of the page may go on with that, a newer one or, at the first address, an older one. So whatever is
// in there keeps its meaning. What is new may be missing (such as made in Kalaha). If that isn't enough, it takes
// another name (see memory.js).
export class Game {
  // computer: ask(...) promises its move, hurry() makes it come at once, and stop() calls it off, see think.js. memory:
  // { load(), save(value) }.
  // leave(): goes back to where the game has been chosen. showRules(): opens the page with the rules. told: how often
  // each hint has come since the page was opened, and what is said only once: choices, about what can be chosen, and in
  // Kalaha tag. The game goes on with it. films, interviews: see films.js and interview.js. There may be none.
  constructor({
    data, clock, sound, computer, memory, leave, showRules, told = {}, films = new Films(),
    interviews = new Interviews(data, films, { load: () => null, save() {} }),
  }) {
    Object.assign(this, { data, clock, sound, computer, memory, goBack: leave, showRules, told, films, interviews });
    const { choice, results, match } = memory.load() || {};
    this.choice = { ...this.kind.choice, ...choice };
    this.results = results || { level: 1, games: 0 };
    this.match = match && !match.over ? { told: {}, ...match } : null;        // the first version kept no told
    // A game whose level has been completed only goes on if its last move was taken back. It does so at the next level.
    if (this.match && this.match.levelDone) this.match.level = this.choice.level;
    this.toolbar = new Toolbar(this, (button) => this.may(button), this.kind.toolbar);
    this.panel = null;           // or a film
    this.interview = null;       // the last one that the teacher has shown. Its frame may still be going away
    this.held = null;            // what is being pressed: { target, on }
    this.last = null;            // the last press that has counted: { x, y, slack, at, front: what was there }
    this.filmOver = -Infinity;   // when the last film has come to its end, or was given up
    this.hasBegun = false;       // see begin()
    this.welcoming = false;      // while somebody says hello: then the choices come
    this.leaving = false;        // while somebody says goodbye
    this.isForTwo = Boolean(this.match && this.match.two);         // also after the game, see figure.js
    this.time = 0;               // ms, also those in which everything stands still
    this.isAsleep = false;       // whether it does because nobody has touched anything for a long time
    this.touched = 0;            // when somebody has done that last
    this.prepare();
    this.forget();
    // Until the first touch, one hears what one hears before a game, also when a saved one goes on.
    this.waitAnew('before');
    this.enter(this.match ? this.match.level : this.choice.level);
    this.show();
    // What has been said in it counts for this page, too.
    for (const [event, count] of Object.entries(this.match ? this.match.told : {})) {
      told[event] = Math.max(told[event] || 0, count);
    }
  }

  prepare() {}

  // Goes on with the game that was saved. If there is none, somebody says hello first, and then one can choose. For two
  // players, the teacher says hello, and then she holds up the sign that shows whose turn it is. She does so from then
  // on, as if somebody had made a move already. But if the start page has only come in between, because the browser
  // doesn't keep something, everything goes on where it was.
  begin() {
    const { match } = this;
    if (this.hasBegun) return;
    this.hasBegun = true;
    if (!match) this.welcoming = true;
    if (match && match.two) match.moved = true;
    this.tell(!match ? 'noGame' : match.two ? 'greetTwo'
      : match.position.player === CHILD ? 'childsTurn' : 'opponentsTurn');
  }

  // Prepares the scene of a level. The figures go on with what they do if it is the same as before.
  enter(level) {
    // Another version may have kept one of its own. In Mølle, the computer would look for a move for ever there.
    if (!LEVELS.includes(level)) throw new Error(`There is no level ${level}`);
    const { data, clock, sound, kind } = this, scene = kind.sceneOf(level, this.match || this.choice);
    if (this.director) this.director.hush();
    if (scene !== this.scene) {
      this.stop();
      this.scene = scene;
      const isNew = () => !this.isGoing || !this.match.moved;
      const about = {
        isNew, isForTwo: () => this.isForTwo,
        next: () => (this.isForTwo && !isNew() && !this.leaving ? this.match.position.player : null),
      };
      this.figures = new Map(scene.figures
        .map((place) => [place.kind, new Figure(this, place, kind.figures[place.kind], about)]));
      this.board = this.makeBoard(scene);
      this.habits = new Habits([...this.figures.values()], this.time);
      this.noises = new Noises(clock, sound, scene.noises);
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
    if (!this.scene) return;
    this.director.hush();
    this.noises.stop();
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

  // Lets ms milliseconds pass. While a panel is open or a film is shown, everything else stands still. But those who do
  // something every now and then don't wait longer for that, and neither does the computer. When a film is over, the
  // game goes on at once.
  tick(ms) {
    const { clock, director, panel } = this;
    this.time += ms;
    if (panel) {
      panel.tick(ms);
      if (!panel.isOver) return;
      this.filmOver = this.time;
      this.closePanel();
    }
    if (this.isAsleep) return;
    clock.advance(panel ? 0 : ms);
    director.tick();
    if (this.panel) return;                                    // the teacher has just begun to show an interview
    if (clock.now - this.touched >= BREAK) this.fallAsleep(); else this.goOn();
    if (!this.panel && !this.isAsleep) this.habits.tick(this.time, () => this.isQuiet);
  }

  // In how many ms one has to look again (see loop.js), because something is due then, and nothing will change until
  // then. 0: in the next frame. Infinity: when somebody touches something. So whatever comes with time has to be a
  // timer of the clock, or in this list. If something is missing there, loop.test.mjs finds out.
  get rest() {
    const { clock: { now, next }, director, habits, thought, waits, time, panel } = this;
    if (panel) return panel.rest;
    if (this.isAsleep) return Infinity;
    if (this.held || this.board.isMoving || director.hasNews) return 0;
    const times = [director.next, now + habits.next - time, waits.since + WAIT, this.touched + BREAK];
    if (thought && thought.since !== null) times.push(now + this.notBefore(thought.since) - time);
    if (this.isAtDoor) {
      const all = [...this.figures.values()];
      if (all.some(({ speaks, speaksUntil }) => speaks && now >= speaksUntil)) return 0;    // it should have been over
      times.push(...all.map(({ speaksUntil }) => speaksUntil));
    }
    // What is late waits for something else.
    const most = thought && thought.move === null ? OFTEN : SELDOM;
    return Math.min(most, next - now, ...times.filter((at) => at > now).map((at) => at - now));
  }

  // Whether a film is shown. Nobody has to touch anything for a long time then.
  get showsFilm() { return this.panel !== null && this.panel.rest < Infinity; }

  // What comes when nobody has anything to say any more.
  goOn() {
    const { director } = this;
    if (!director.idle || (this.isAtDoor && [...this.figures.values()].some(({ speaks }) => speaks))) return;
    if (this.leaving) { this.leave(); return; }
    if (this.welcoming) { this.openChoices(); return; }
    this.lookForAdvice();
    if (this.stage === 'opponent' && this.isQuiet) this.letComputerPlay();
    this.wait();
  }

  // Whether nobody does anything, not even blink, and nothing moves on the board.
  get isQuiet() {
    return this.director.idle && !this.board.isBusy && ![...this.figures.values()].some(({ busy }) => busy);
  }

  // It waits for a while after everything has become quiet, and moves as soon as it is quiet again after that. A click
  // on a figure or a panel makes no difference to that while, but after a click on the board (see tellClick) it begins
  // again.
  letComputerPlay() {
    const { clock, time } = this;
    if (!this.thought) {
      const thought = this.thought = { since: null, move: null, error: null, until: clock.now + LONGEST };
      this.ask().then((move) => { thought.move = move; }, (error) => { thought.error = error; });
    }
    const { thought } = this, { move } = thought;
    if (thought.error) throw thought.error;
    if (thought.since === null) thought.since = time;
    if (move === null && clock.now >= thought.until) {
      thought.until = Infinity;
      this.computer.hurry();
    } else if (move !== null && time >= this.notBefore(thought.since)) {
      if (!this.isMove(move)) throw new Error(`The computer can't play ${JSON.stringify(move)}`);
      this.playMove(move);
    }
  }

  // When all is quiet: what the teacher has to say about the position on the board. The computer waits for that.
  lookForAdvice() {}

  // If nothing happens for a while, somebody says something. The time goes on while somebody talks, but nobody is
  // interrupted.
  wait() {
    const { waits: { events, next, since }, clock, director } = this;
    if (!events.length || clock.now - since < WAIT || !director.idle) return;
    director.post(events[next], TALK);
    this.waits = { events, next: Math.min(next + 1, events.length - 1), since: clock.now };
  }

  // That time begins anew. What is said then depends on what is to be done now.
  waitAnew(stage = this.waitsFor) {
    this.waits = { events: this.kind.waits[stage] || [], next: 0, since: this.clock.now };
  }

  get waitsFor() { return this.stage; }

  // When nobody has touched anything for a long time, everything ends as with a click, and then stands still.
  fallAsleep() {
    this.finish();
    this.isAsleep = true;
  }

  // Somebody has touched something.
  wake() {
    this.isAsleep = false;
    this.touched = this.clock.now;
    this.waitAnew();
  }

  // Everything that belongs to the position on the board.
  forget() {
    this.thought = null;           // of the computer
    this.computer.stop();
    this.lastClick = null;
    this.waitAnew();
  }

  // Nobody says again what they have said before, and signs go down.
  startAfresh() {
    this.director.forget();
    for (const figure of this.figures.values()) figure.goBack();
  }

  // Nobody does anything of their own accord any more, such as blinking.
  endHabits() { for (const figure of this.figures.values()) if (figure.isAlone) figure.finish(); }

  // --- the game

  start(two) {
    const { choice } = this, { level } = choice;
    // told: how often each hint has come in this game.
    this.match = {
      ...choice, two, ...this.newMatch(), told: {}, moved: false, over: false, levelDone: false, past: [], future: [],
    };
    if (this.results.level !== level) this.results = { level, games: 0 };
    this.isForTwo = two;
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

  tellWhoIsNext() { this.tell(this.match.position.player === CHILD ? 'player1Next' : 'player2Next'); }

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
    const { match } = this, before = this.stateNow(), counts = !match.two, isBack = from === match.past;
    if (counts && match.over && !match.levelDone) this.results.games >>= 1;
    to.push(before);
    // Earlier versions kept no over, because no game was over then. But they kept that nobody had moved.
    Object.assign(match, { over: false }, from.pop(), { moved: true });
    if (counts && match.over) this.countGame(match.won);
    this.director.hush();
    this.endHabits();
    if (isBack) this.startAfresh();
    this.forget();
    this.show(before);
    const isNew = before.over || match.position.player !== before.position.player;
    if (match.two && !match.over && isNew) this.tellWhoIsNext();
    this.save();
  }

  tell(name, details) { this.director.post(...(this.kind.events[name] || EVENTS[name]), details); }

  // Lets the teacher say what she has found (see hints.js), if that isn't null. Each step with a mark in the tables
  // counts for the limits: her sign, and with every click on her, what she says and mostly the light on the board, too.
  // So a hint that somebody has asked for comes less often. An interview only counts when somebody has seen it.
  tellHint(hint) {
    if (!hint) return;
    const { event, ...details } = hint, { teacher, match: { told } } = this;
    this.director.post(event, TALK, { ...details, counted: () => { teacher.has(event, told); this.save(); } });
  }

  // Somebody has clicked on the teacher when she had an interview to show. film: its number, see interview.js.
  showInterview(film) {
    const { kind, teacher, match: { told } } = this;
    this.open(new Interview(this, kind.interview, film, () => { teacher.hasShown(film, told); this.save(); }));
    this.interview = this.panel;
  }

  save() {
    const { choice, results, match } = this;
    this.memory.save({ choice, results, match });
  }

  // Goes back to where the game has been chosen.
  leave() {
    this.stop();
    this.close();
    this.goBack();
  }

  // Nothing is heard of the game any more, wherever it was. The page can take it away like that at any time.
  close() {
    this.computer.stop();
    if (this.panel) this.panel.hush();                         // a film may not have begun yet
    this.sound.silence();
  }

  // --- fingers, mouse and keys

  // A finger or the mouse button goes down at a point of the picture, moves, and goes up again. What counts is where
  // it goes down, and that it is still there when it goes up. Only figures don't wait for that, see answer().
  // slack: how far off a finger may be, in pixels of the picture. The mouse is exact.
  press(x, y, slack = 0) {
    const { panel, front, isTooLate } = this, one = { x, y, slack, at: this.time };
    const on = !isTooLate && !this.isSecondHalf(one);
    this.wake();
    if (on || isTooLate) this.last = { ...one, front: isTooLate ? null : front };
    if (panel) {
      if (on) panel.press(x, y);
      if (panel.isOver) this.closePanel();
      return;
    }
    this.held = { target: on ? this.targetAt(x, y, slack) : {}, on, slack };
    this.showPressed();
  }

  // A figure answers as soon as it is pressed. After that, everything goes on, even if the button is still down.
  answer() {
    const { target } = this.held;
    this.held = null;
    this.click(target);
  }

  // Whether somebody who presses now still means the film that has just gone.
  get isTooLate() { return this.time - this.filmOver < TOO_LATE; }

  // What somebody who presses has before them: a film or a panel, somebody who says hello or goodbye, or the board.
  get front() {
    if (this.panel) return this.showsFilm ? 'film' : this.panel;
    return this.welcoming ? 'hello' : this.leaving ? 'goodbye' : 'board';
  }

  // Whether that is only the rest of a double click whose first half has brought up something else, such as a panel.
  // Then it means nothing, and neither does it in a film or an interview. In a panel, every click counts, however fast
  // they come, and so it does on the board.
  isSecondHalf(one) {
    const { last, showsFilm } = this;
    if (last === null || (!showsFilm && last.front === this.front)) return false;
    // A finger may be off both times. But where there are other things to press, somebody may mean one of those.
    return isTwice(last, one, showsFilm ? last.slack + one.slack : one.slack);
  }

  move(x, y) {
    if (this.panel) { this.panel.move(x, y); return; }
    if (!this.held) return;
    const { target, slack } = this.held, { kind, name } = this.targetAt(x, y, slack);
    this.held.on = kind === target.kind && name === target.name;
    this.showPressed();
  }

  release() {
    const { held, panel } = this;
    if (panel) {
      this.choose(panel.release());
    } else {
      this.cancel();
      if (held && held.on) this.click(held.target);
    }
    this.wake();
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
      case 'video': return this.films.has(this.kind.films.video);
      case 'back': return this.match !== null && this.match.past.length > 0;
      case 'forward': return this.match !== null && this.match.future.length > 0;
      default: return true;
    }
  }

  // Whether somebody says hello or goodbye. Then, a click on the board or on a figure only ends that.
  get isAtDoor() { return this.welcoming || this.leaving; }

  click({ kind, name }) {
    if (this.leaving) this.leave();
    else if (kind === 'button') { if (this.may(name)) this.use(name); }        // perhaps not any more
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

  // Esc.
  closeByKey() { if (!this.isTooLate) this.closePanel(); }

  // A button of the toolbar.
  use(button) {
    const { match, kind, films } = this, film = kind.films[button];
    // If it can't be shown, the button does what it does without one.
    if (films.has(film)) { this.open(new Film(this, film, { instead: () => this.use(button) })); return; }
    switch (button) {
      case 'leave':
        if (this.isGoing && match.past.length) { this.open(new Panel(this, kind.save)); break; }
        // There is no move in it, or not any more, so there is nothing to keep. If there is no game at all, what the
        // browser has stays there. It could be one that couldn't be shown (see putGame in main.js).
        if (match) { this.match = null; this.save(); }
        this.sayGoodbye('leave');
        break;
      case 'rules':
        if (this.welcoming) this.finish();
        this.filmOver = -Infinity;                             // whoever comes back from them means the game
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
    this.welcoming = false;
    if (told.choices) return;
    told.choices = 1;                                         // the first time since the page was opened
    panel.advise();
  }

  // A panel or a film. If somebody was just saying hello, the choices come after a film.
  open(panel) {
    this.cancel();                     // it can come by itself while a finger is down
    this.finish();
    this.panel = panel;
  }

  // Ends whatever goes on, even a blink. Nobody goes on talking afterwards.
  finish() {
    this.director.hush();
    for (const one of [this.board, ...this.figures.values(), this.interview]) if (one) one.finish();
  }

  closePanel() {
    const { panel } = this;
    this.panel = null;
    if (panel) { panel.hush(); panel.leave(); }
    this.wake();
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
      if (button === 'discard') this.match = null;
      this.save();                       // also what has been saved already: perhaps the browser hasn't kept it
      this.sayGoodbye('leaveGame');
    }
  }

  sayGoodbye(event) {
    this.finish();
    this.forget();
    this.tell(event);
    this.welcoming = false;
    this.leaving = true;
  }

  // --- what it looks like

  get background() { return this.scene.background; }

  parts() {
    const { board, figures, toolbar, interview, panel } = this, onTop = new Set([interview, panel]);
    return [
      ...board.back(), ...[...figures.values()].flatMap((figure) => figure.parts()), ...board.front(),
      ...toolbar.parts(), ...[...onTop].flatMap((one) => (one ? one.parts() : [])),
    ];
  }
}
