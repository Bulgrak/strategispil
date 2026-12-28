// Keeps how far the player has got for the next time, in the browser's localStorage: for each game what was chosen, the
// levels and the game that goes on, and which one was played last.

const OURS = 'strategispil.';          // so the names begin there. Other pages may use the same storage

export class Memory {
  // storage: localStorage, or null if the browser doesn't give it to the page. fails(): is called when the browser
  // doesn't keep something. One can play on all the same, but when the page is closed, it is gone.
  constructor(storage, fails = () => {}) {
    Object.assign(this, { storage, fails });
    this.texts = new Map();      // what this page has read or written last, by the names
    this.unkept = new Set();     // the names of what the browser hasn't kept
  }

  // null: nothing was kept, or nobody can read it.
  load(name) {
    if (!this.unkept.has(name)) this.texts.set(name, this.read(name));
    try { return JSON.parse(this.texts.get(name)); } catch { return null; }
  }

  save(name, value) {
    const text = JSON.stringify(value), isNews = this.isKept;
    this.texts.set(name, text);
    try {
      this.storage.setItem(OURS + name, text);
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

  // Whether another window of the browser has gone on with it since this page has read or written it.
  isOutdated(name) {
    const text = this.read(name);
    return !this.unkept.has(name) && text !== null && text !== this.texts.get(name);
  }

  // For a game that can't go on from what was kept. Without the game that went on, it may, and the level isn't lost
  // then. If there was none, it has to begin from nothing. What was kept is put aside, for a version that can read it.
  giveUp(name) {
    const all = this.load(name), { match, ...rest } = all || {};
    this.save(name + '.aside', all);
    this.save(name, match ? rest : null);
  }

  read(name) { try { return this.storage.getItem(OURS + name); } catch { return null; } }
}
