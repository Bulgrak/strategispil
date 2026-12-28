// Keeps how far the player has got for the next time, in the browser's localStorage: for each game what was chosen, the
// levels and the game that goes on, and which one was played last.

const OURS = 'strategispil.';          // so the names begin there. Other pages may use the same storage

export class Memory {
  // storage: localStorage, or null if the browser doesn't give it to the page. fails(): is called when the browser
  // doesn't keep something. One can play on all the same, but when the page is closed, it is gone.
  constructor(storage, fails = () => {}) {
    Object.assign(this, { storage, fails });
    this.texts = new Map();      // by the names, what this page goes on from: what it has read or saved last
    this.seen = new Map();       // what the browser had there then. Something else, if it hasn't kept the last one
    this.unkept = new Set();     // the names of what the browser hasn't kept
    this.useless = new Set();    // the names of what no game can go on from, as long as the browser has it
  }

  // null: nothing was kept, or nobody can read it.
  load(name) {
    if (!this.unkept.has(name) || this.isOutdated(name)) {
      const text = this.read(name);
      this.texts.set(name, text);
      this.seen.set(name, text);
      this.unkept.delete(name);
      this.useless.delete(name);                           // perhaps a game can go on from it now
    }
    try { return JSON.parse(this.texts.get(name)); } catch { return null; }
  }

  save(name, value) {
    const text = JSON.stringify(value), isNews = this.isKept;
    this.texts.set(name, text);
    // The browser has got it already. If there is something else now, another window has gone on with it.
    if (text === this.seen.get(name) && this.read(name) !== null) { this.unkept.delete(name); return; }
    try {
      if (this.useless.has(name)) this.storage.setItem(OURS + name + '.aside', this.seen.get(name));
      this.useless.delete(name);
      this.storage.setItem(OURS + name, text);
      this.seen.set(name, text);
      this.unkept.delete(name);
    } catch (error) {
      this.unkept.add(name);
      if (!isNews) return;
      console.error(error);
      this.fails();
    }
  }

  // Whether all of it will be there the next time.
  get isKept() { return this.unkept.size === 0; }

  // Whether another window of the browser has gone on with it since this page has read or saved it.
  isOutdated(name) {
    const text = this.read(name);
    return text !== null && text !== this.seen.get(name);
  }

  // A game can't go on from what has been loaded. It stays there all the same: perhaps something else is wrong, and it
  // can the next time. Only when there is something else to save, it is put aside, for a version that can read it.
  giveUp(name) { if (this.seen.get(name)) this.useless.add(name); }

  read(name) { try { return this.storage.getItem(OURS + name); } catch { return null; } }
}
