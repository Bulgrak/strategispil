// Shows a film. To a game, it is like a panel (see panels.js): everything else stands still meanwhile. A press anywhere
// ends it.

import { Cinepak } from './cinepak.js';
import { decodeMsAdpcm } from './msadpcm.js';
import { Rle } from './rle.js';
import { HEIGHT, WIDTH } from './stage.js';

const DECODERS = { '\x01\0\0\0': Rle, cvid: Cinepak };         // by how the pictures are packed, see avi.js
const MS_ADPCM = 2;                                            // the only way in which the sound is packed
const PATIENCE = 1000;       // ms: if one hasn't heard anything new for so long, the film goes on without its sound

export class Film {
  // The films are smaller than the picture, or as large. x, y: where the film is in it.
  constructor({ sound, films }, number, [x, y] = [0, 0]) {
    Object.assign(this, { sound, x, y });
    this.film = null;                  // see readAvi. Until it is there, one sees what one has seen before
    this.picture = null;               // the one that is shown, see stage.js
    this.next = 0;                     // the number of the next one
    this.now = this.waited = 0;        // ms: how much of it one has seen, and how long the sound has stood still
    this.voice = { isHeard: false, stop() {} };
    this.isOver = false;
    films.load(number).then((film) => this.begin(film)).catch((error) => {
      console.error(error);
      this.isOver = true;
    });
  }

  begin(film) {
    if (this.isOver) return;                                   // somebody has ended it already
    const { width, height, packing, sound } = film, Decoder = DECODERS[packing];
    if (!Decoder || (sound && sound.format !== MS_ADPCM)) throw new Error('This kind of film isn\'t known');
    if (this.x + width > WIDTH || this.y + height > HEIGHT) throw new Error('A film is too large');
    this.decoder = new Decoder(film);
    this.film = film;
    this.show(0);
    if (sound) this.voice = this.sound.playSamples({ rate: sound.rate, samples: decodeMsAdpcm(sound) });
  }

  // Lets time pass. As long as one hears something, the pictures follow that, however long ms is: on a phone, a sound
  // can begin a while after it was meant to, or stand still because of a call.
  tick(ms) {
    const { film, voice } = this;
    if (!film || this.isOver) return;
    this.waited += ms;
    if (!voice.isHeard) this.now += ms;
    else if (voice.time > this.now) [this.now, this.waited] = [voice.time, 0];
    else if (this.waited >= PATIENCE) voice.stop();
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
    let { next } = this;
    while (next < film.frames.length && !hasNews(film.frames[next])) next++;
    const until = Math.max(0, next * film.ms - now);
    return voice.isHeard ? Math.min(PATIENCE, until) : until;
  }

  press() { this.isOver = true; }
  move() {}
  release() { return null; }
  invites() { return false; }

  hush() {
    this.isOver = true;
    this.voice.stop();
  }

  leave() {}

  parts() { return this.picture ? [{ picture: this.picture, x: this.x, y: this.y }] : []; }
}

// A picture in which nothing is new has no bytes, or only two that say that it is over.
const hasNews = (packed) => packed.length > 2;
