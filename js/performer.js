// Carries out behaviours for the director (see director.js), as the boards of Mølle and Go-Moku do: one after another.
// Several things can go on at the same time in one of them, each for as long as it takes.

export class Performer {
  // behaviours: { number: the method that carries it out }. Those that are missing do nothing. lasting: the methods
  // that leave something behind.
  constructor(clock, behaviours, lasting) {
    Object.assign(this, { clock, behaviours, lasting });
    this.going = new Set();            // what takes some time: { off, end }
    this.task = null;                  // what is told when all that is over: { done }
    this.silent = false;
  }

  get isBusy() { return this.going.size > 0; }

  // Whether the picture can change at any moment.
  get isMoving() { return this.isBusy; }

  // details: what the event was about. done() is called at the end.
  perform(behaviour, details) {
    this.finish();
    this.task = { done: details.done || (() => {}) };
    const what = this.behaviours[behaviour];
    if (what) this[what](details);
    if (!this.isBusy) this.complete();
  }

  // The same at once and without a sound, if it leaves something behind.
  settle(behaviour, details) {
    if (!this.lasting.includes(this.behaviours[behaviour])) return;
    this.silent = true;
    this.perform(behaviour, { ...details, done: null });
    this.finish();
    this.silent = false;
  }

  // Brings what is going on to its end.
  finish() {
    for (const one of [...this.going]) this.over(one, true);
    if (this.task) this.complete();
  }

  complete() {
    const { task } = this;
    this.task = null;
    if (task) task.done();
  }

  // Something that takes ms milliseconds. end(cut) is called then, or earlier when it is cut short.
  last(ms, end) {
    const one = { end };
    one.off = this.clock.after(ms, () => { this.over(one, false); if (!this.isBusy) this.complete(); });
    this.going.add(one);
  }

  over(one, cut) {
    this.going.delete(one);
    one.off();
    one.end(cut);
  }
}
