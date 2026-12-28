// Where everything is on Go-Moku's three boards, each in ten sizes. Places are pixels of the 640 by 480 picture. The
// other numbers are those of pictures, animations, sounds and tables in the game's data file.

import { SIZES } from './rules.js';

// How wide and high a square of the board is, for each size (see SIZES). Between two of them, there is a line.
const SQUARES = [37, 33, 30, 27, 25, 23, 22, 20, 19, 18], LINE = 2;

const still = SIZES.map(() => [0, 0]);

// background: the picture with the smallest board. The others follow it. corners: for each size, where the first square
// is, by its upper left corner. shift, for a figure: by how much it is moved, for each size. stones: what they are
// like, see stones.js. noises: sounds in the background, and after how many seconds at least and at most they come
// again. hands: where the opponent's hand is when he lets go of a stone, by the pose that he is in. signs: as in
// kalaha/scenes.js.
const SCENES = [
  {
    name: 'painting',
    background: 29000,
    corners: [
      [52, 119], [52, 119], [52, 118], [52, 117], [52, 119], [52, 119], [42, 110], [51, 119], [46, 113], [42, 119],
    ],
    figures: [
      {
        kind: 'samurai',
        shift: [[0, 0], [-1, 0], [1, 0], [-3, 0], [0, 0], [-1, 0], [-1, 0], [0, 0], [0, 0], [-1, 0]],
      },
      {
        kind: 'monkey',
        shift: [[0, 0], [0, 0], [0, -1], [0, -2], [0, 0], [0, 0], [0, -9], [0, 0], [0, -6], [0, 0]],
        signs: { next: [103024, 103025], won: [103027, 103028], raised: [25102, 25101], turned: [25103, 25104] },
      },
    ],
    opponent: 'samurai', teacher: 'monkey',
    stones: 'flowers',
    noises: [[29023, 35, 70], [29024, 40, 80], [29025, 40, 80]],
  },
  {
    name: 'garden',
    background: 29010,
    corners: [
      [48, 113], [48, 113], [47, 111], [50, 114], [48, 114], [48, 114], [39, 113], [47, 113], [41, 113], [39, 113],
    ],
    figures: [
      { kind: 'geisha', shift: still },
      {
        kind: 'monkey',
        shift: [[0, -6], [0, -6], [0, -8], [0, -5], [0, -5], [0, -5], [0, -6], [0, -6], [0, -6], [0, -6]],
        signs: { next: [103062, 103063], won: [103064, 103065], raised: [25109, 25108], turned: [25110, 25111] },
      },
    ],
    opponent: 'geisha', teacher: 'monkey',
    stones: 'butterflies',
    hands: { 1: [424, 261], 2: [386, 362], 3: [376, 272] },
    noises: [[29023, 35, 70], [29024, 40, 80], [29025, 40, 80]],
  },
  {
    name: 'relief',
    background: 29020,
    corners: [
      [42, 122], [44, 123], [43, 122], [44, 123], [42, 121], [43, 121], [42, 121], [42, 121], [42, 121], [39, 118],
    ],
    figures: [
      { kind: 'dragon', shift: still },
      {
        kind: 'turtle', shift: still,
        signs: { next: [104019, 104020], won: [104025, 104026], raised: [28008, 28009], turned: [28041, 28040] },
      },
    ],
    opponent: 'dragon', teacher: 'turtle',
    stones: 'sparks',
    noises: [],
  },
];

// The scene for a level and a size of the board. The painting is for levels 1 to 5, the garden for 6 to 8, the relief
// for 9 and 10. It is always the same object for the same scene.
const made = new Map();
export function sceneOf(level, { size }) {
  const all = SCENES[level <= 5 ? 0 : level <= 8 ? 1 : 2], number = SIZES.indexOf(size), key = all.name + size;
  if (!made.has(key)) {
    const [left, top] = all.corners[number], square = SQUARES[number], apart = square + LINE;
    const middle = (first, i) => first + (square >> 1) + i * apart;
    made.set(key, {
      ...all, size, apart, background: all.background + number,
      figures: all.figures.map((figure) => ({ ...figure, shift: figure.shift[number] })),
      columns: Array.from({ length: size }, (_, i) => middle(left, i)),        // the middles of the squares
      rows: Array.from({ length: size }, (_, i) => middle(top, i)),
    });
  }
  return made.get(key);
}

// The first of the tables that say what the board does in the game. There is one for each level.
export const BOARD_TABLES = 0x19A9;

// The figures, as in moelle/scenes.js.
export const FIGURES = {
  samurai: {
    behaviours: 100, pose: 1, first: 24014, usual: [1, 2, 3], animations: 0x13FA, tables: 0x1AA9,
    gestures: [1, 2, 3, 4, 8, 9, 11, 14, 16, 18, 35],
  },
  geisha: {
    behaviours: 101, pose: 1, first: 26014, usual: [1, 2, 3], animations: 0x140A, tables: 0x1BA9,
    gestures: [1, 2, 3, 4, 8, 9, 11, 14, 16, 18, 35],
  },
  dragon: {
    behaviours: 102, pose: 1, first: 27007, usual: [1], animations: 0x141A, tables: 0x1CA9,
    gestures: [1, 2, 3, 4, 8, 9, 11, 14, 16, 18],
  },
  monkey: {
    behaviours: 103, pose: 2, first: 25023, usual: [1, 2, 3], up: 8, down: 2, animations: 0x142A, tables: 0x1DA9,
    gestures: [1, 2, 3, 4, 9, 14, 24, 25, 58, 61, 62, 63],
  },
  turtle: {
    behaviours: 104, pose: 1, first: 28010, usual: [1], up: 4, down: 1, animations: 0x143A, tables: 0x1EA9,
    gestures: [1, 2, 3, 4, 14, 19, 20, 27, 28],
  },
};
