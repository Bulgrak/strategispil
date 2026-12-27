// The panels of Kalaha: what can be chosen before a game, and the question whether to save it. All places are from
// the upper left corner of the panel. See panels.js.

import { LEVELS } from '../panels.js';

export const CHOICES = {
  picture: 22039, x: 91, y: 105, high: 29, click: 15027,
  buttons: [
    { name: 'cancel', picture: 22040, x: 16, y: 230 },
    { name: 'two', picture: 22041, x: 157, y: 230 },
    { name: 'computer', picture: 22042, x: 309, y: 230 },
  ],
  lamp: { picture: 22043, width: 20, height: 20 },
  fields: [
    { name: 'expert', area: [28, 132, 213, 223], values: [true, false], places: [[37, 151], [37, 185]] },
    {
      name: 'each', area: [243, 132, 428, 223], values: [3, 4, 5, 6, 7],
      places: [256, 291, 325, 359, 393].map((x) => [x, 170]),
    },
    {
      name: 'level', area: [28, 13, 428, 123], values: LEVELS, marker: { picture: 22044, width: 12, height: 24 },
      places: [71, 91, 110, 129, 148, 184, 221, 259, 309, 357].map((x) => [x, 31]),
    },
  ],
};

export const SAVE = {
  picture: 22045, x: 120, y: 184, high: 29,
  buttons: [
    { name: 'cancel', picture: 22046, x: 15, y: 71 },
    { name: 'discard', picture: 22078, x: 160, y: 71 },
    { name: 'save', picture: 22047, x: 278, y: 71 },
  ],
};
