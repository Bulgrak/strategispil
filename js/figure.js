// One of the figures behind the board. It is always in one of its poses, and goes from one to another with an
// animation. What it can do is in the game's data: each of its behaviours has animations for some of the poses.

import { below, byWeight, oneOf } from './chance.js';
import { covers } from './stage.js';

export class Figure {
  // place: { shift: [x, y], shape }, from a scene. kind: its numbers, see FIGURES in kalaha/scenes.js.
  constructor({ data, clock, sound }, { shift, shape }, kind) {
    Object.assign(this, { data, clock, sound, shift, shape, pose: kind.pose });
    this.ways = readWays(data.table('TLP ', kind.animations));
    this.changes = readChanges(data.table('TTR ', kind.animations));
    // What it does by itself every now and then. The first one is blinking.
    this.habits = data.records('TRR ', kind.tables, 7)
      .map(([, loud, behaviour, least, more]) => ({ loud: loud === 1, behaviour, least, more }));
    // What it says when it is clicked and has said nothing else before.
    this.answers = data.records('TRC ', kind.tables, 5).map(([weight, , , behaviour]) => ({ weight, behaviour }));
    this.gestures = kind.gestures.map((number) => kind.behaviours * 1000 + number);
    this.busy = null;         // what it is doing: { pose and last picture at the end, timer, done }
    this.voice = null;        // the sound that it has made last
    this.speaksUntil = 0;
    this.rest();
  }

  // What it looks like before it has done anything: the first picture of its blinking. Many animations end with that
  // one, but not all.
  rest() {
    const way = this.ways.get(this.habits[0].behaviour).find(({ from }) => from === this.pose);
    this.shown = this.data.animation(way.animations[0].number)[0].parts;
  }

  // Does something, and calls done() after it. choice: which of the animations to take, where that isn't left to
  // chance. cue() is called at the word that others wait for.
  perform(behaviour, { choice, cue = () => {}, done = () => {} } = {}) {
    if (this.busy) this.finish();
    const all = this.ways.get(behaviour);
    if (!all) { done(); return; }           // some behaviours mean: do nothing
    const here = all.filter(({ from }) => from === this.pose), way = oneOf(here.length ? here : all);
    const chosen = way.animations[choice] || byWeight(way.animations, ({ weight }) => weight);
    const numbers = [chosen.number], change = this.changes.get(this.pose + '>' + way.from);
    if (!here.length && change) numbers.unshift(oneOf(change));
    const frames = numbers.flatMap((number) => this.data.animation(number));
    this.busy = { pose: way.to, last: frames[frames.length - 1].parts, done, timer: null };
    this.show(frames, 0, cue);
  }

  // Whether a click lets it do this once more. Some behaviours are only gestures, or words that fit just once.
  mayRepeat(behaviour) { return !this.gestures.includes(behaviour); }

  // Whether it can do something without changing its pose first.
  can(behaviour) { return (this.ways.get(behaviour) || []).some(({ from }) => from === this.pose); }

  show(frames, i, cue) {
    const { busy } = this;
    if (i === frames.length) { this.end(); return; }
    const { ms, sound, parts } = frames[i];
    this.shown = parts;
    if (sound) this.speak(sound);
    busy.timer = this.clock.after(ms, () => this.show(frames, i + 1, cue));
    if (frames[i].cue) cue();
  }

  // Many sounds are longer than what is left of their animation. They go on after it, until the figure makes another.
  speak(number) {
    this.hush();
    this.voice = this.sound.play(number);
    this.speaksUntil = this.clock.now + this.data.soundLength(number);
  }

  // Whether one can still hear it.
  get speaks() { return this.clock.now < this.speaksUntil; }

  // It has done what it was doing. The last picture stays until it does something else.
  end() {
    const { busy } = this;
    this.busy = null;
    busy.timer();
    this.pose = busy.pose;
    this.shown = busy.last;
    busy.done();
  }

  // The same at once, even if that wasn't over yet. Nothing is to be heard of it any more.
  finish() {
    this.hush();
    if (this.busy) this.end();
  }

  hush() {
    if (this.voice) this.voice.stop();
    this.voice = null;
    this.speaksUntil = 0;
  }

  // The pictures to draw now, from back to front.
  parts() {
    const [x, y] = this.shift;
    return this.shown.map((part) => ({ picture: part.picture, x: part.x + x, y: part.y + y }));
  }

  covers(x, y) { return (this.shape ? [this.shape] : this.parts()).some((part) => covers(this.data, part, x, y)); }
}

// The numbers of all animations of a figure.
export function animationsOf(data, { animations }) {
  const ways = [...readWays(data.table('TLP ', animations)).values()].flat();
  return [
    ...ways.flatMap((way) => way.animations.map(({ number }) => number)),
    ...[...readChanges(data.table('TTR ', animations)).values()].flat(),
  ];
}

// { behaviour: [{ from, to, animations: [{ weight, number }] }] }: from which pose to which.
function readWays(table) {
  const ways = new Map();
  let at = 1;
  for (let i = 0; i < table[0]; i++) {
    const [behaviour, from, to, count] = table.slice(at, at + 4), animations = [];
    at += 4;
    for (let k = 0; k < count; k++, at += 2) animations.push({ weight: table[at], number: table[at + 1] });
    if (!ways.has(behaviour)) ways.set(behaviour, []);
    ways.get(behaviour).push({ from, to, animations });
  }
  return ways;
}

// 'from>to': the animations that change the pose.
function readChanges(table) {
  const changes = new Map();
  let at = 1;
  for (let i = 0; i < table[0]; i++) {
    const [from, to, count] = table.slice(at, at + 3);
    at += 3;
    changes.set(from + '>' + to, table.slice(at, at + count));
    at += count;
  }
  return changes;
}

// Lets a figure follow its habits. mayStart(loud) says whether it can do something now, with sound or without.
export class Habits {
  constructor(clock, figure, mayStart) {
    this.timers = figure.habits.map((habit) => {
      let off = null;
      const wait = () => {
        off = clock.after(habit.least + below(habit.more + 1), () => {
          if (!figure.busy && figure.can(habit.behaviour) && mayStart(habit.loud)) figure.perform(habit.behaviour);
          wait();
        });
      };
      wait();
      return () => off();
    });
  }

  stop() { this.timers.forEach((off) => off()); }
}
