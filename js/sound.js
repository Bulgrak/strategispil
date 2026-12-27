// Plays the game's sounds.

const KEPT = 120;            // seconds of unpacked sound to keep; that is about 10 MB

export class Sound {
  constructor(data) {
    this.data = data;
    this.context = null;
    this.buffers = new Map();   // the last ones used are at the end
    this.playing = new Set();   // what can be heard now
  }

  // Browsers only let a page make sounds after a tap or a key, so this has to be called from one.
  start() {
    if (!this.context) {
      // On an iPhone this lets the game be heard with the ring switch off, like a video.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      this.context = new AudioContext();
      this.output = limiter(this.context);
    }
    this.go();
  }

  pause() { if (this.context) this.context.suspend().catch(() => {}); }

  go() { if (this.context && this.context.state !== 'running') this.context.resume().catch(() => {}); }

  // Returns something with stop(). again: whether it goes on and on until then.
  play(number, { again = false } = {}) {
    if (!this.context || !this.data.has('IMA ', number)) return { stop() {} };
    const source = this.context.createBufferSource();
    source.buffer = this.buffer(number);
    source.loop = again;
    source.connect(this.output);
    source.start();
    const { playing } = this, one = {
      stop() { playing.delete(one); try { source.stop(); } catch { /* it is over already */ } },
    };
    source.onended = () => playing.delete(one);
    playing.add(one);
    return one;
  }

  // Nothing is to be heard any more.
  silence() { for (const one of [...this.playing]) one.stop(); }

  buffer(number) {
    let buffer = this.buffers.get(number);
    if (!buffer) {
      const { rate, samples } = this.data.sound(number);
      buffer = this.context.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
    }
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
