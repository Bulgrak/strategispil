// Lets time pass for the game that is shown, and looks at it again only when there may be something new to see: in
// every frame while something moves, otherwise when the next thing is due. Most of the time nothing changes at all, and
// a phone that is busy 60 times a second for that has an empty battery sooner.

const FRAME = 16;            // ms. What is due within that time comes with the next frame
// ms between two looks, at least. Some screens show 120 frames a second. Half of them are enough for this game. But one
// with about 100 gets them all: without a frame here and there, everything would move unevenly. It would, too, if one
// frame of 120 were enough now and then. Some browsers only tell whole milliseconds, and then it can seem to take 9.
const SHORTEST = 9.5;
// ms. If a look comes so much later than it was meant to, the page has been held up. The game's time stands still then.
const LATE = 100;

export class Loop {
  // pass(ms): lets so many milliseconds pass. show(): shows what is new. rest(): in how many ms one has to look again.
  // 0: in the next frame. Infinity: nothing changes until something comes from outside, see touch(). fail(error): is
  // told if one of them goes wrong. Everything stands still then.
  constructor({ pass, show, rest, fail }) {
    Object.assign(this, { pass, show, rest, fail, isOn: false, before: 0, looked: -Infinity, planned: 0 });
    this.frame = this.timer = undefined;
  }

  // From now on, time passes.
  start() {
    this.isOn = true;
    this.before = performance.now();
    this.plan(0);
  }

  // It stands still.
  stop() {
    this.isOn = false;
    this.callOff();
  }

  // Something comes from outside, such as a finger: what() lets the game know. That is just now, so the time until now
  // has to pass before it. One sees in the next frame what has come of it. But if that time has brought something that
  // stops everything, such as the rules, it was meant for what one has seen before that.
  touch(what) {
    this.attempt(() => {
      if (this.isOn) this.goOn(performance.now()); else this.start();
      if (!this.isOn) return;
      what();
      if (this.isOn) this.plan(0);
    });
  }

  look(now) {
    this.attempt(() => {
      this.looked = now;
      this.goOn(now);
      if (this.isOn) this.show();
      if (this.isOn) this.plan(this.rest());
    });
  }

  // Does what(), and sees to it that nobody waits for ever if that goes wrong.
  attempt(what) {
    try { what(); } catch (error) {
      this.stop();
      this.fail(error);
    }
  }

  goOn(now) {
    const ms = Math.max(0, Math.min(now - this.before, this.planned + LATE));
    this.before = Math.max(this.before, now);          // a frame can have begun before the last touch
    this.pass(ms);
  }

  plan(ms) {
    this.callOff();
    this.planned = ms;
    if (ms <= FRAME) this.nextFrame();
    else if (ms < Infinity) this.timer = setTimeout(() => this.look(performance.now()), Math.ceil(ms));
  }

  nextFrame() {
    this.frame = requestAnimationFrame((now) => {
      if (now - this.looked < SHORTEST) this.nextFrame(); else this.look(now);
    });
  }

  callOff() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
  }
}
