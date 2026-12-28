// One of the figures behind the board. It is always in one of its poses, and goes from one to another with an
// animation. What it can do is in the game's data: each of its behaviours has animations for some of the poses.

import { below, oneOf } from './chance.js';
import { covers } from './stage.js';

const STAYS = 75;          // percent: how often a figure is in the same pose again after it has done something
const LATE = 1000;         // ms: how much later than it should its voice may end. If it takes longer, nobody hears it

export class Figure {
  // place: { shift: [x, y], shape, signs }, from a scene. kind: its numbers, see FIGURES in kalaha/scenes.js. game:
  // isNew(): whether nobody has made a move in it yet, or it is over. isForTwo(). next(): whose turn it is then, from
  // the first move to the last, otherwise null. Only a teacher has signs, and holds one up all that time.
  constructor({ data, clock, sound }, { shift, shape, signs = null }, kind, game) {
    Object.assign(this, { data, clock, sound, shift, shape, signs, kind, game, pose: kind.pose });
    this.ways = readWays(data.table('TLP ', kind.animations));
    this.changes = readChanges(data.table('TTR ', kind.animations));
    // What it does by itself every now and then. The first one is blinking.
    this.habits = data.records('TRR ', kind.tables, 7)
      .map(([, , behaviour, least, more]) => ({ behaviour, least, more }));
    // What it says when it is clicked and has said nothing else before.
    this.answers = data.records('TRC ', kind.tables, 5).map(([weight, , , behaviour]) => ({ weight, behaviour }));
    this.gestures = kind.gestures.map((number) => kind.behaviours * 1000 + number);
    this.busy = null;         // what it is doing: { pose and last picture at the end, timer, done, isAlone }
    this.voice = null;        // the sound that it has made last
    this.speaksUntil = 0;
    this.shown = this.lastPicture([{ number: kind.first }]);
  }

  // Does something, and calls done() after it. choice: which of the animations to take, where that isn't left to
  // chance. cue() is called at the word that others wait for.
  perform(behaviour, { choice, cue, done = () => {} } = {}) {
    if (this.busy) this.finish();
    const { steps, pose } = this.plan(behaviour, choice);
    if (steps.length) this.play(steps, pose, { cue, done }); else done();         // some behaviours mean: do nothing
  }

  // The same as one of its habits, if that is possible in its pose. A sign stays up then.
  follow(behaviour) {
    if (this.holdsSign) return;
    const { pose } = this, way = (this.ways.get(behaviour) || []).find(({ from }) => from === pose);
    if (way && (way.to === pose || this.isUsual(pose))) this.play([stepOf(way)], way.to, { isAlone: true });
  }

  // It should have done this, but the next move has come first. All that matters then is whose turn it is.
  skip(behaviour) {
    const turn = this.holdsSign ? this.signs.next.indexOf(behaviour) : -1;
    if (turn >= 0) this.shown = this.lastPicture([{ number: this.signs.turned[turn] }]);
  }

  // Whether it does something of its own accord just now.
  get isAlone() { return this.busy !== null && this.busy.isAlone; }

  // Lowers a sign that it needn't hold up any more. atOnce: one doesn't see how.
  goBack(atOnce = false) {
    if (this.busy) this.finish();
    const { pose } = this;
    if (this.isUsual(pose) || this.holdsSign) return;
    const next = this.nextPose(), steps = this.change(pose, next);
    if (steps.length && !atOnce) { this.play(steps, next, { isAlone: true }); return; }
    this.pose = next;
    if (steps.length) this.shown = this.lastPicture(steps);
  }

  // --- poses

  // Those that aren't usual are for a sign: that the teacher has something to say, for example.
  isUsual(pose) { return this.kind.usual.includes(pose); }

  // Whether this is a teacher who shows two players whose turn it is.
  get holdsSign() { return this.signs !== null && this.game.next() !== null; }

  // The pose in which it will be after what it does now.
  nextPose() {
    const { pose, signs, game, kind: { usual, atFirst, up, down } } = this;
    if (signs && game.isForTwo()) return this.holdsSign ? up : down;
    if (signs && pose === up) return down;
    if (this.isUsual(pose) && below(100) < STAYS) return pose;
    return oneOf(atFirst && game.isNew() ? atFirst : usual);
  }

  // How it does something: { steps, pose }. steps: animations, and in which pose each of them begins. pose: the one at
  // the end. If it can't do that in the pose that it is in, or the next one isn't the right one, it changes it.
  plan(behaviour, choice) {
    const ways = this.ways.get(behaviour), { pose, signs, game, kind: { up } } = this;
    if (!ways) return { steps: [], pose };
    const [first] = ways, here = ways.filter(({ from }) => from === pose);
    const turn = signs ? signs.next.indexOf(behaviour) : -1, winner = signs ? signs.won.indexOf(behaviour) : -1;
    if (turn >= 0) {
      if (pose === up) return { steps: [{ from: up, number: signs.turned[turn] }], pose: up };
      return { steps: [...(first.from === up ? [] : this.change(pose, first.from)), stepOf(first, choice)], pose: up };
    }
    const player = winner < 0 ? game.next() : winner;
    if (!this.isUsual(first.to)) {                              // a sign: that is how it stays
      const way = here[0] || first;
      return { steps: [...this.change(pose, way.from, player), stepOf(way, choice)], pose: way.to };
    }
    const next = this.nextPose(), there = ways.filter(({ to }) => to === next);
    const way = here.find(({ to }) => to === next) || oneOf(here) || oneOf(there) || oneOf(ways);
    return {
      steps: [...this.change(pose, way.from), stepOf(way, choice), ...this.change(way.to, next, player)], pose: next,
    };
  }

  // The step from one pose to another, as a list. There isn't always one. player: whose sign the teacher holds up.
  change(from, to, player) {
    if (from === to) return [];
    if (this.signs && to === this.kind.up) return [{ from, number: this.signs.raised[player] }];
    const numbers = this.changes.get(from + '>' + to);
    return numbers ? [{ from, number: oneOf(numbers) }] : [];
  }

  // Whether a click lets it do this once more. Some behaviours are only gestures, or words that fit just once.
  mayRepeat(behaviour) { return !this.gestures.includes(behaviour); }

  // --- animations

  // steps, pose: see plan().
  play(steps, pose, { isAlone = false, cue = () => {}, done = () => {} } = {}) {
    const frames = steps.flatMap(({ from, number }) => (
      this.data.animation(number).map((frame) => ({ ...frame, pose: from }))));
    this.busy = { pose, last: this.lastPicture(steps), done, timer: null, isAlone };
    this.show(frames, 0, cue);
  }

  // The last picture stays until it does something else.
  lastPicture(steps) {
    const frames = this.data.animation(steps[steps.length - 1].number);
    return frames[frames.length - 1].parts;
  }

  show(frames, i, cue) {
    const { busy } = this;
    if (i === frames.length) { this.end(); return; }
    const { ms, sound, parts, pose } = frames[i];
    this.pose = pose;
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

  // Whether one can still hear it. A loudspeaker that has been resting begins a bit later, and so it ends later, too.
  get speaks() {
    const { clock: { now }, voice, speaksUntil } = this;
    return now < speaksUntil || (voice !== null && Boolean(voice.isHeard) && now < speaksUntil + LATE);
  }

  // It has done what it was doing.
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

const stepOf = ({ from, animations }, choice) => ({ from, number: animations[choice] || oneOf(animations) });

// The numbers of all animations of a figure.
export function animationsOf(data, { first, animations }) {
  const ways = [...readWays(data.table('TLP ', animations)).values()].flat();
  const changes = [...readChanges(data.table('TTR ', animations)).values()].flat();
  return [first, ...ways.flatMap((way) => way.animations), ...changes];
}

// { behaviour: [{ from, to, animations }] }: from which pose to which, and the numbers of its animations. (The table
// has another number for each of them, but that is always 1.)
function readWays(table) {
  const ways = new Map();
  for (let i = 0, at = 1; i < table[0] && at < table.length; i++) {
    const [behaviour, from, to, count] = table.slice(at, at + 4), animations = [];
    at += 4;
    for (let k = 0; k < count && at < table.length; k++, at += 2) animations.push(table[at + 1]);
    if (!ways.has(behaviour)) ways.set(behaviour, []);
    ways.get(behaviour).push({ from, to, animations });
  }
  return ways;
}

// 'from>to': the animations that change the pose.
function readChanges(table) {
  const changes = new Map();
  for (let i = 0, at = 1; i < table[0] && at < table.length; i++) {
    const [from, to, count] = table.slice(at, at + 3), first = at + 3;
    at = first + Math.max(0, count);
    changes.set(from + '>' + to, table.slice(first, at));
  }
  return changes;
}

// Lets figures follow their habits.
export class Habits {
  // now: the time in ms, which never stands still here.
  constructor(figures, now) {
    this.all = figures.flatMap((figure) => figure.habits.map((habit) => ({ figure, ...habit })));
    for (const habit of this.all) this.wait(habit, now);
  }

  // When it is time for it again.
  wait(habit, now) { habit.at = now + habit.least + below(habit.more + 1); }

  // When the next of them is due.
  get next() { return Math.min(...this.all.map(({ at }) => at)); }

  // may(): whether somebody can do something of their own accord now. If not, they don't make up for it later.
  tick(now, may) {
    for (const habit of this.all) {
      if (now < habit.at) continue;
      this.wait(habit, now);
      if (may()) habit.figure.follow(habit.behaviour);
    }
  }
}
