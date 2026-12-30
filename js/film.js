// Shows a film. To a game, it is like a panel (see panels.js): everything else stands still meanwhile. A press anywhere
// ends it.

import { hasNews } from './avi.js';
import { Cinepak } from './cinepak.js';
import { placeOf } from './films.js';
import { decodeMsAdpcm } from './msadpcm.js';
import { Rle } from './rle.js';

const DECODERS = { '\x01\0\0\0': Rle, cvid: Cinepak };         // by how the pictures are packed, see avi.js
const MOMENT = 1000;         // ms: so often, somebody looks at how far the sound is
const OFTEN = 250;           // ms: the same while a call interrupts it, for example
const PATIENCE = 3000;       // ms: if the sound has stood still for so long, the film goes on without it
const LONGEST = 10000;       // ms: a film that isn't there after that doesn't come any more

export class Film {
  // instead(): is called when the film is over because it can't be shown.
  constructor({ sound, films }, number, { instead = () => {} } = {}) {
    Object.assign(this, { sound, films, number, instead });
    [this.x, this.y] = placeOf(number);
    this.film = null;                  // see readFilm. Until it is there, one sees what one has seen before
    this.picture = null;               // the one that is shown, see stage.js
    this.next = 0;                     // the number of the next one
    // ms: how much of it one has seen, how long one has waited for it to come, or for its sound to go on, and how long
    // that stands still already. If a call interrupts it, only the last one goes on.
    this.now = this.waited = this.still = 0;
    this.voice = { isHeard: false, stop() {} };
    this.heard = undefined;            // ms: how far that was at the last look
    this.hasMoved = false;             // whether it has got any further since the beginning
    this.isOver = this.hasFailed = false;
    films.load(number).then((film) => this.begin(film)).catch((error) => this.fail(error));
  }

  begin(film) {
    if (this.isOver) return;                                   // somebody has ended it already
    const { packing, sound } = film;
    this.decoder = new DECODERS[packing](film);
    this.film = film;
    this.show(0);
    try {
      if (sound) this.voice = this.sound.playSamples({ rate: sound.rate, samples: decodeMsAdpcm(sound) });
    } catch (error) { console.error(error); }                  // one can see it all the same
    [this.heard, this.waited] = [this.voice.time, 0];
  }

  // It can't be shown. From now on, the page does without it.
  fail(error) {
    console.error(error);
    this.films.giveUp(this.number);
    this.isOver = this.hasFailed = true;
  }

  // Whether somebody has seen something of it.
  get isSeen() { return this.picture !== null; }

  // Whether something interrupts the sound that will be over again, such as a call. If one hasn't heard any of it yet,
  // the device may not want to play it at all.
  get isHeldUp() { return this.hasMoved && this.voice.isHeard && this.sound.isInterrupted; }

  // Lets time pass. As long as one hears something, the pictures follow that, however long ms is: on a phone, a sound
  // can begin a while after it was meant to. If it stands still, so does the film, and somebody asks for the sound now
  // and then: after some calls, a phone waits for that. A call may take as long as it likes.
  tick(ms) {
    const { film, voice, sound } = this;
    if (this.isOver) return;
    this.waited += ms;
    if (!film) {
      if (this.waited >= LONGEST) this.fail(new Error('A film doesn\'t come'));
      return;
    }
    if (!voice.isHeard) this.now += ms;
    else if (voice.time !== this.heard) {
      [this.heard, this.hasMoved, this.waited, this.still] = [voice.time, true, 0, 0];
      this.now = Math.max(this.now, voice.time);               // a loudspeaker far away can be seconds behind at first
    } else {
      this.still += ms;
      if (Math.floor(this.still / MOMENT) > Math.floor((this.still - ms) / MOMENT)) sound.wake();
      if (this.isHeldUp) this.waited = 0; else if (this.waited >= PATIENCE) voice.stop();
    }
    this.show(Math.floor(this.now / film.ms));
    if (this.now >= film.frames.length * film.ms) this.isOver = true;
  }

  // Unpacks the pictures up to this one. None can be left out, because each only tells what is new in it. Often, that
  // is nothing.
  show(last) {
    const { film: { width, height, frames }, decoder } = this;
    let isNew = false;
    for (; this.next <= last && this.next < frames.length; this.next++) {
      if (!hasNews(frames[this.next])) continue;
      decoder.unpack(frames[this.next]);
      isNew = true;
    }
    // Another object, so that it is drawn. The colours are in the pixels already.
    if (isNew) this.picture = { width, height, x: 0, y: 0, pixels: decoder.pixels, colors: null };
  }

  // In how many ms there is something new to see, or it is over, or one has to look at the sound.
  get rest() {
    const { film, voice, now } = this;
    if (!film || this.isOver) return 0;
    if (this.isHeldUp) return OFTEN;
    let { next } = this;
    while (next < film.frames.length && !hasNews(film.frames[next])) next++;
    const until = Math.max(0, next * film.ms - now);
    return voice.isHeard ? Math.min(MOMENT, until) : until;
  }

  // As long as there is nothing to see, a press isn't meant for the film: somebody has pressed the button once more,
  // because nothing seemed to happen. But if that takes long, one can get away from it.
  press() { if (this.film || this.waited >= MOMENT) this.isOver = true; }
  move() {}
  release() { return null; }
  invites() { return false; }

  hush() {
    this.isOver = true;
    this.voice.stop();
  }

  leave() { if (this.hasFailed) this.instead(); }

  parts() { return this.picture ? [{ picture: this.picture, x: this.x, y: this.y }] : []; }
}
