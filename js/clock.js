// The game's own time. It stands still while the page isn't shown, and tests can turn it by hand.

export class Clock {
  constructor() { this.now = 0; this.timers = []; }     // sorted by time

  // Calls what() in ms milliseconds. Returns a function that calls it off.
  after(ms, what) {
    const timer = { at: this.now + Math.max(0, ms), what };
    let i = this.timers.length;
    while (i > 0 && this.timers[i - 1].at > timer.at) i--;
    this.timers.splice(i, 0, timer);
    return () => {
      const at = this.timers.indexOf(timer);
      if (at >= 0) this.timers.splice(at, 1);
    };
  }

  // When the next of them is due.
  get next() { return this.timers.length ? this.timers[0].at : Infinity; }

  advance(ms) {
    const until = this.now + ms;
    while (this.timers.length && this.timers[0].at <= until) {
      const timer = this.timers.shift();
      this.now = timer.at;
      timer.what();
    }
    this.now = until;
  }
}
