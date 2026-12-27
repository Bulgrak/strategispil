// The sounds in the background of a scene: birds, insects and the like, every now and then.

import { below } from './chance.js';

export class Noises {
  // noises: [sound, seconds at least, seconds at most] each.
  constructor(clock, sound, noises) {
    this.offs = noises.map(() => () => {});
    this.heard = [];           // the last one of each
    noises.forEach(([number, least, most], i) => {
      const wait = () => {
        this.offs[i] = clock.after((least + below(most - least + 1)) * 1000, () => {
          this.heard[i] = sound.play(number);
          wait();
        });
      };
      wait();
    });
  }

  // Some go on for 6 seconds. They belong to the scene, so they end with it.
  stop() {
    this.offs.forEach((off) => off());
    this.heard.forEach((noise) => noise.stop());
  }
}
