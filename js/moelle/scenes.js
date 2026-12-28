// Where everything is on Mølle's three boards. Places are pixels of the 640 by 480 picture. The other numbers are
// those of pictures, animations, sounds and tables in the game's data file.

import { below } from '../chance.js';

// The village is for levels 1 to 5, the ship for 6 to 8, the carved board for 9 and 10.
export function sceneOf(level) { return SCENES[level <= 5 ? 0 : level <= 8 ? 1 : 2]; }

const around = ([x, y], spread) => [x - spread + below(2 * spread + 1), y - spread + below(2 * spread + 1)];

// figures: from back to front, and how far off the places in their animations they are. signs: as in kalaha/scenes.js.
// places: the middle of each place, in the order of the rules (rules.js). piles: where a player's i-th piece lies
// before it is on the board. In the village, those of player 1 are in a barrel. pieces: which kind they are, see
// pieces.js. noises: sounds in the background, and after how many seconds at least and at most they come again.
export const SCENES = [
  {
    name: 'village',
    background: 15000,
    figures: [
      { kind: 'woman', shift: [0, 0] },
      {
        kind: 'seagull', shift: [-5, 105],
        signs: { next: [79, 80], won: [81, 82], raised: [12116, 12117], turned: [12119, 12118] },
      },
    ],
    opponent: 'woman', teacher: 'seagull',
    pieces: 'shells',
    noises: [[15008, 60, 120], [15009, 70, 140], [15010, 80, 160]],
    places: [
      [219, 249], [376, 249], [533, 249], [553, 344], [577, 459], [377, 459], [179, 459], [201, 343],
      [264, 275], [376, 275], [489, 275], [499, 344], [510, 420], [375, 421], [245, 421], [254, 345],
      [314, 304], [376, 304], [440, 304], [444, 344], [446, 383], [376, 384], [307, 383], [310, 344],
    ],
    piles: [(i) => [578 + 6 * i, 233 + 26 * i], null],
  },
  {
    name: 'ship',
    background: 15001,
    figures: [
      {
        kind: 'seagull', shift: [0, 0],
        signs: { next: [85, 86], won: [87, 88], raised: [12123, 12124], turned: [12126, 12125] },
      },
      { kind: 'viking', shift: [0, 0] },
    ],
    opponent: 'viking', teacher: 'seagull',
    pieces: 'coins',
    noises: [[15018, 40, 80], [15019, 30, 60], [15020, 50, 100], [15021, 60, 120], [15035, 70, 140]],
    places: [
      [228, 238], [374, 250], [511, 255], [556, 315], [624, 413], [319, 412], [20, 404], [142, 303],
      [253, 266], [366, 272], [480, 276], [495, 314], [512, 367], [334, 367], [155, 363], [212, 307],
      [294, 293], [358, 297], [427, 298], [429, 315], [428, 333], [345, 332], [267, 332], [281, 310],
    ],
    piles: [(i) => [259 + 40 * i, 430], (i) => around(i < 3 ? [34, 340] : i < 6 ? [56, 324] : [83, 308], 12)],
  },
  {
    name: 'carved board',
    background: 15002,
    figures: [
      { kind: 'face', shift: [0, 0] },
      {
        kind: 'carving', shift: [0, 0],
        signs: { next: [4027, 4026], won: [4030, 4031], raised: [14008, 14009], turned: [14043, 14042] },
      },
    ],
    opponent: 'face', teacher: 'carving',
    pieces: 'stones',
    noises: [],
    places: [
      [115, 130], [268, 130], [424, 131], [425, 285], [425, 441], [266, 441], [112, 442], [112, 286],
      [160, 178], [268, 178], [377, 178], [377, 286], [376, 394], [267, 395], [159, 395], [158, 285],
      [210, 226], [268, 226], [327, 227], [329, 285], [327, 345], [267, 347], [209, 346], [209, 285],
    ],
    piles: [() => around([51, 401], 25), () => around([51, 257], 25)],
  },
];

// The first of the tables that say what the board does in the game. There is one for each level.
export const BOARD_TABLES = 0x1989;

// The figures, as in kalaha/scenes.js. atFirst: the poses that the woman chooses from while nobody has made a move.
export const FIGURES = {
  woman: {
    behaviours: 1, pose: 2, first: 11021, usual: [1, 2, 3], atFirst: [2, 3], animations: 0x1398, tables: 0x1489,
    gestures: [1, 2, 3, 4, 10, 12, 24, 25, 34, 35, 36, 38, 51],
  },
  seagull: {
    behaviours: 0, pose: 1, first: 12002, usual: [1, 2, 3], up: 8, down: 2, animations: 0x13A8, tables: 0x1589,
    gestures: [1, 2, 3, 4, 73, 79, 80, 83, 84, 85, 86],
  },
  viking: {
    behaviours: 2, pose: 1, first: 10004, usual: [1, 2, 3], animations: 0x13B8, tables: 0x1689,
    gestures: [1, 2, 3, 4, 8, 10, 13, 14, 22, 27, 28, 33],
  },
  face: {
    behaviours: 3, pose: 1, first: 13016, usual: [1], animations: 0x13C8, tables: 0x1789,
    gestures: [1, 2, 3, 4, 9, 23, 24, 25, 33, 34],
  },
  carving: {
    behaviours: 4, pose: 1, first: 14010, usual: [1], up: 4, down: 1, animations: 0x13D8, tables: 0x1889,
    gestures: [1, 2, 3, 4, 22, 26, 27, 33, 40],
  },
};
