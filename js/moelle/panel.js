// The panels of Mølle: what can be chosen before a game, and the question whether to save it. All places are from the
// upper left corner of the panel. See panels.js.

import { LEVELS } from '../panels.js';

export const CHOICES = {
  picture: 15044, x: 91, y: 96, high: 26, click: 15001,
  buttons: [
    { name: 'cancel', picture: 15045, x: 33, y: 247 },
    { name: 'two', picture: 15046, x: 150, y: 247 },
    { name: 'computer', picture: 15047, x: 300, y: 247 },
  ],
  lamp: { picture: 15048, width: 17, height: 18 },
  fields: [
    { name: 'expert', area: [28, 155, 228, 230], values: [true, false], places: [[43, 169], [43, 203]] },
    { name: 'leap', area: [250, 155, 430, 230], values: [true, false], places: [[272, 180], [272, 202]] },
    {
      name: 'level', area: [28, 20, 428, 140], values: LEVELS, marker: { picture: 15049, width: 11, height: 24 },
      places: [65, 84, 104, 123, 142, 186, 223, 261, 319, 368].map((x) => [x, 47]),
    },
  ],
};

export const SAVE = {
  picture: 15056, x: 119, y: 182, high: 34,
  buttons: [
    { name: 'cancel', picture: 15057, x: 38, y: 72 },
    { name: 'discard', picture: 15059, x: 165, y: 72 },
    { name: 'save', picture: 15058, x: 284, y: 72 },
  ],
};
