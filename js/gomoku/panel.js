// The panels of Go-Moku: what can be chosen before a game, and the question whether to save it. All places are from the
// upper left corner of the panel. See panels.js.

import { LEVELS } from '../panels.js';
import { SIZES } from './rules.js';

export const CHOICES = {
  picture: 29164, x: 83, y: 96, high: 26, click: 29001,
  buttons: [
    { name: 'cancel', picture: 29165, x: 33, y: 247 },
    { name: 'two', picture: 29166, x: 153, y: 247 },
    { name: 'computer', picture: 29167, x: 302, y: 247 },
  ],
  lamp: { picture: 29168, width: 17, height: 18 },
  fields: [
    { name: 'expert', area: [34, 154, 215, 244], values: [true, false], places: [[42, 169], [42, 203]] },
    {
      name: 'size', area: [252, 154, 435, 244], values: SIZES, marker: { picture: 29170, width: 7, height: 21 },
      places: [273, 287, 301, 315, 329, 343, 358, 372, 386, 400].map((x) => [x, 183]),
      label: { picture: 29189, x: 325, y: 207, width: 32 },
    },
    {
      name: 'level', area: [34, 21, 435, 144], values: LEVELS, marker: { picture: 29169, width: 11, height: 24 },
      places: [77, 97, 116, 135, 154, 188, 225, 263, 313, 362].map((x) => [x, 47]),
    },
  ],
};

export const SAVE = {
  picture: 29190, x: 114, y: 172, high: 26,
  buttons: [
    { name: 'cancel', picture: 29191, x: 30, y: 93 },
    { name: 'discard', picture: 29193, x: 168, y: 93 },
    { name: 'save', picture: 29192, x: 300, y: 93 },
  ],
};
