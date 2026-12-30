// Four people tell where they need strategy. Now and then, the teacher holds up a sign for that instead of giving a
// hint. If somebody clicks on her then, a stone frame comes in beside the toolbar, and the film is shown in it.

import { oneOf } from './chance.js';
import { Film } from './film.js';
import { INTERVIEWS } from './films.js';

export const OFFER = 42;               // the event that the teacher has one to show
const LIST = ['vib ', 7100, 129];      // the table with their numbers. Only the first one in each record means anything
const [FIRST] = INTERVIEWS, LAST = 7100;

const FRAME = [165, -216];             // how far the stone frame is from where its animations have it
const NAME = [420, 100];               // where one sees something before the film comes
const READS = 3000;                    // ms that one sees that

// Which of them the player hasn't seen yet. That is the same for all games.
export class Interviews {
  // memory: { load(), save(value) }, for the numbers of those that somebody has seen.
  constructor(data, films, memory) { Object.assign(this, { data, films, memory }); }

  // The list has twelve numbers, but there are only four films, so each of them comes several times. The last number is
  // a mistake in the game. It means the first film, which goes on coming because of that, however often one sees it.
  get unseen() {
    if (!INTERVIEWS.every((number) => this.films.has(number))) return [];
    const seen = this.memory.load() || [];
    return this.data.records(...LIST).map(([number]) => number).filter((number) => !seen.includes(number));
  }

  draw() {
    const number = oneOf(this.unseen);
    return number >= FIRST && number <= LAST ? number : FIRST;
  }

  crossOff(number) { this.memory.save([...new Set([...this.memory.load() || [], number])]); }
}

// The film for a number of the list. The first four are its own number, and then three in a row mean the same one.
const filmFor = (number) => (INTERVIEWS.includes(number) ? number : FIRST + Math.floor((number - FIRST - 4) / 3));

// Shows one of them. To a game, it is like a panel (see panels.js) until the film is over. Then the frame goes away,
// while the game goes on already.
export class Interview {
  // look: { comes, goes: the animations of the frame, names: the first of the pictures that one sees before a film }.
  // There should be a name in these pictures, but they are empty, and those of two games have each other's colours. The
  // original shows them all the same, in the colours of the game. done(): somebody has seen the film, or some of it.
  constructor({ data, clock, sound, films }, { comes, goes, names }, number, done) {
    Object.assign(this, { clock, sound, films, number, done, film: null });
    this.goes = moved(data.animation(goes));
    const steps = moved(data.animation(comes)), { parts } = steps[steps.length - 1], [x, y] = NAME;
    const { colors } = data.picture(parts[0].picture), picture = { ...data.picture(names + number - FIRST), colors };
    this.steps = [...steps, { ms: READS, sound: 0, parts: [...parts, { picture, x, y }] }];
    this.off = () => {};
    this.go(0);
  }

  get isOver() { return this.film !== null && this.film.isOver; }
  get isSeen() { return this.film !== null && this.film.isSeen; }

  // at: the number of the step that comes now. After the last one comes the film.
  go(at) {
    this.at = at;
    if (at === this.steps.length) { this.film = new Film(this, filmFor(this.number)); return; }
    this.left = this.steps[at].ms;
    this.show(this.steps[at]);
  }

  show({ sound, parts }) {
    this.shown = parts;
    if (sound) this.sound.play(sound);
  }

  tick(ms) {
    if (this.film) { this.film.tick(ms); return; }
    this.left -= ms;
    while (this.left <= 0 && !this.film) {
      const { left } = this;
      this.go(this.at + 1);
      this.left += left;
    }
  }

  get rest() { return this.film ? this.film.rest : this.left; }

  // The first press leads to the last step, the next one to the film, and one more ends it.
  press() { if (this.film) this.film.press(); else this.go(Math.max(this.at + 1, this.steps.length - 1)); }
  move() {}
  release() { return null; }
  invites() { return false; }

  hush() { if (this.film) this.film.hush(); }

  leave() {
    if (this.isSeen) this.done();
    this.film = null;
    this.goAway(0);
  }

  // One sees how the frame goes away.
  goAway(at) {
    const step = this.goes[at];
    if (!step) { this.finish(); return; }
    this.show(step);
    this.off = this.clock.after(step.ms, () => this.goAway(at + 1));
  }

  // It is gone at once.
  finish() {
    this.off();
    this.shown = [];
  }

  parts() { return [...this.shown, ...(this.film ? this.film.parts() : [])]; }
}

// The steps of an animation of the frame, where one sees them.
function moved(frames) {
  const [right, down] = FRAME, move = ({ picture, x, y }) => ({ picture, x: x + right, y: y + down });
  return frames.map(({ ms, sound, parts }) => ({ ms, sound, parts: parts.map(move) }));
}
