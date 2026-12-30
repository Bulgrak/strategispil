// Plays the game's sounds.
//
// Even if there is nothing to hear, a phone works all the time as long as there could be: hundreds of times a second, it
// asks what comes next. So the loudspeaker rests when it has been quiet for a while. The next sound wakes it up, or
// somebody who touches the picture, because then there is mostly something to hear soon.

const KEPT = 120;            // seconds of unpacked sound to keep; that is about 10 MB
const QUIET = 5000;          // ms without a sound until the loudspeaker rests

export class Sound {
  constructor(data) {
    this.data = data;
    this.context = null;
    this.buffers = new Map();   // the last ones used are at the end
    this.playing = new Set();   // what can be heard now
    this.isPaused = false;      // whether the page wants to be silent
    this.isResting = false;     // a browser needs a moment for it, and until then, it says that it is still running
    this.timer = undefined;
  }

  // Whether the phone has silenced the page, for a call for example.
  get isInterrupted() { return this.context?.state === 'interrupted'; }

  // Browsers only let a page make sounds after a tap or a key, so this has to be called from one. If there is no way to
  // make any, one plays without.
  start() {
    if (!this.context) {
      try {
        // On an iPhone this lets the game be heard with the ring switch off, like a video.
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
        const context = new AudioContext();
        this.output = limiter(context);
        this.context = context;
      } catch (error) { console.error(error); }
    }
    this.go();
  }

  // Everything that can be heard stops in the middle, and goes on from there later.
  pause() {
    this.isPaused = true;
    this.rest();
  }

  go() {
    this.isPaused = false;
    this.wake();
  }

  rest() {
    clearTimeout(this.timer);
    this.isResting = true;
    if (this.context) this.context.suspend().catch(() => {});
  }

  wake() {
    if (!this.context || this.isPaused) return;
    // After a call, a phone may wait until somebody asks for the sound.
    if (this.isResting || this.context.state !== 'running') this.context.resume().catch(() => {});
    this.isResting = false;
    this.restSoon();
  }

  restSoon() {
    clearTimeout(this.timer);
    if (!this.playing.size && !this.isResting) this.timer = setTimeout(() => this.rest(), QUIET);
  }

  // Returns something with stop(), and isHeard: whether it isn't over yet. again: whether it goes on and on until then.
  play(number, { again = false } = {}) {
    if (!this.context || !this.data.has('IMA ', number)) return { stop() {}, isHeard: false };
    return this.playBuffer(this.buffer(number), again);
  }

  // The same for a sound that isn't one of the game's: { rate, samples }. It isn't kept.
  playSamples(sound) {
    return this.context ? this.playBuffer(this.bufferOf(sound), false) : { stop() {}, isHeard: false };
  }

  // time: how many ms one has heard of it. The loudspeaker can be a good while behind.
  playBuffer(buffer, again) {
    const { context, playing } = this, source = context.createBufferSource(), since = context.currentTime;
    source.buffer = buffer;
    source.loop = again;
    source.connect(this.output);
    source.start();
    const over = () => { if (playing.delete(one)) this.restSoon(); };
    const one = {
      stop() { over(); try { source.stop(); } catch { /* it is over already */ } },
      get isHeard() { return playing.has(one); },
      get time() { return (context.currentTime - since - (context.outputLatency || 0)) * 1000; },
    };
    source.onended = over;
    playing.add(one);
    this.wake();
    return one;
  }

  // Nothing is to be heard any more.
  silence() { for (const one of [...this.playing]) one.stop(); }

  buffer(number) {
    const buffer = this.buffers.get(number) || this.bufferOf(this.data.sound(number));
    this.buffers.delete(number);
    this.buffers.set(number, buffer);
    let seconds = 0;
    for (const [, { duration }] of this.buffers) seconds += duration;
    for (const [old, { duration }] of this.buffers) {
      if (seconds <= KEPT || old === number) break;
      this.buffers.delete(old);
      seconds -= duration;
    }
    return buffer;
  }

  bufferOf({ rate, samples }) {
    const buffer = this.context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }
}

// Nearly every sound is as loud as can be, so two at the same time would be distorted. This turns such moments down.
function limiter(context) {
  const node = context.createDynamicsCompressor();
  for (const [what, value] of Object.entries({ threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 })) {
    node[what].value = value;
  }
  node.connect(context.destination);
  return node;
}
