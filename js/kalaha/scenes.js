// Where everything is on Kalaha's three boards. Places are pixels of the 640 by 480 picture. The other numbers
// are those of pictures, animations, sounds and tables in the game's data file.

// The savannah is for levels 1 to 5, the village for 6 to 8, the dark board for 9 and 10.
export function sceneOf(level) { return SCENES[level <= 5 ? 0 : level <= 8 ? 1 : 2]; }

// Sounds in the background: which one, and after how many seconds at least and at most it comes again.
const NOISES = [[22008, 60, 150], [22009, 40, 160], [22010, 50, 120], [22011, 100, 240], [22013, 70, 150]];

// The signs that the teacher holds up in a game for two. Her behaviours: it is the turn of player 1 or 2 now (next), or
// one of them has won (won). Her animations: the sign of each player comes up (raised), or she turns it to that side
// (turned).
const SIGNS = { next: [301037, 301038], won: [301042, 301043], raised: [18121, 18122], turned: [18124, 18123] };

// figures: from back to front, and how far off the places in their animations they are.
// places: the holes and stores, in the order of the rules (rules.js). A hole: the corners of its rectangle (left,
// top, right, bottom). A store: the two ends of the line along which its stones lie. Then for both the point that
// stones fly to. stones: the picture of the first kind of stone, and the grid on which they lie in a hole. sorts:
// whether stones that come to a place together with others get in line there: the lower one lies, the further in front
// it is. light: what lies under the stones of a store that lights up.
export const SCENES = [
  {
    name: 'savannah',
    background: 22000,
    figures: [{ kind: 'boy', shift: [0, 0] }, { kind: 'hyena', shift: [0, -32], signs: SIGNS }],
    opponent: 'boy', teacher: 'hyena',
    stones: { few: { picture: 22004, grid: [15, 10] }, many: { picture: 22010, grid: [12, 8] } },
    sorts: true,
    light: { 6: [22079, 553, 262], 13: [22089, 0, 266] },
    noises: NOISES,
    places: [
      [71, 341, 143, 412, 105, 376], [163, 344, 241, 412, 199, 374], [254, 347, 327, 411, 286, 377],
      [341, 348, 415, 417, 372, 380], [427, 349, 494, 421, 461, 379], [501, 344, 573, 418, 539, 382],
      [579, 294, 614, 360, 609, 343],
      [486, 269, 546, 328, 512, 296], [411, 269, 473, 336, 440, 297], [335, 272, 394, 332, 363, 300],
      [260, 271, 326, 333, 289, 300], [186, 271, 246, 330, 216, 300], [101, 267, 172, 333, 136, 300],
      [48, 295, 4, 370, 40, 346],
    ],
  },
  {
    name: 'village',
    background: 22001,
    figures: [{ kind: 'hyena', shift: [0, 0], signs: SIGNS }, { kind: 'villager', shift: [0, 0] }],
    opponent: 'villager', teacher: 'hyena',
    stones: { few: { picture: 22016, grid: [12, 8] }, many: { picture: 22022, grid: [10, 6] } },
    sorts: true,
    light: { 6: [22099, 554, 299], 13: [22109, 55, 296] },
    noises: NOISES,
    places: [
      [124, 365, 181, 421, 152, 394], [201, 367, 255, 425, 229, 396], [274, 367, 331, 425, 301, 395],
      [351, 367, 408, 424, 382, 393], [429, 367, 488, 422, 460, 394], [500, 368, 558, 426, 530, 394],
      [565, 311, 583, 397, 581, 365],
      [492, 299, 544, 354, 519, 323], [425, 299, 483, 353, 455, 322], [353, 298, 409, 352, 381, 323],
      [280, 296, 337, 352, 311, 320], [216, 297, 268, 352, 244, 320], [145, 298, 197, 352, 173, 323],
      [100, 312, 70, 397, 97, 362],
    ],
  },
  {
    name: 'dark board',
    background: 22002,
    // Only parts of these figures are drawn, over the background. For clicks there are pictures of their whole shape.
    figures: [
      { kind: 'animal', shift: [0, 0], shape: { picture: 22191, x: 46, y: 51 } },
      {
        kind: 'helper', shift: [0, 0], shape: { picture: 22192, x: 265, y: 61 },
        // In its table, those that are turned are the wrong way round. The program from 1996 has them like this, too.
        signs: { next: [304007, 304008], won: [304027, 304028], raised: [21008, 21009], turned: [21042, 21043] },
      },
    ],
    opponent: 'animal', teacher: 'helper',
    stones: { few: { picture: 22028, grid: [12, 12] }, many: { picture: 22034, grid: [10, 10] } },
    sorts: false,
    light: { 6: [22119, 562, 243], 13: [22129, 9, 238] },
    noises: [],
    places: [
      [87, 358, 155, 438, 115, 397], [167, 358, 236, 436, 194, 399], [248, 357, 315, 437, 276, 399],
      [328, 359, 394, 436, 357, 398], [412, 357, 481, 439, 440, 399], [490, 360, 555, 439, 518, 394],
      [594, 270, 594, 395, 599, 361],
      [490, 252, 557, 334, 518, 294], [411, 251, 479, 336, 440, 293], [328, 253, 395, 331, 357, 292],
      [247, 251, 316, 333, 276, 292], [167, 252, 236, 331, 191, 293], [86, 250, 156, 333, 117, 289],
      [41, 270, 38, 392, 44, 349],
    ],
  },
];

// The first of the tables that say what the board does in the game. There is one for each level.
export const BOARD_TABLES = 0x1999;

// From this many stones a hole on, the smaller ones are used.
export const MANY = 5;

// The figures. behaviours: the numbers of their behaviours start with this one. pose: the one they start in, with the
// last picture of the animation first. usual: the poses that they are in unless they hold up a sign. up, down: for a
// teacher, the pose with a sign for two players, and the one after that. animations: the tables with what they can do.
// tables: those with what they do by themselves, what they say when they are clicked, and, for each level, what they
// say and do in the game (see director.js). gestures: the behaviours that a click doesn't bring again.
export const FIGURES = {
  boy: {
    behaviours: 300, pose: 1, first: 17010, usual: [1, 2, 3], animations: 0x1449, tables: 0x1F99,
    gestures: [1, 2, 3, 4, 8, 9, 11, 14, 16, 18],
  },
  hyena: {
    behaviours: 301, pose: 1, first: 18008, usual: [1, 2, 3], up: 8, down: 2, animations: 0x1459, tables: 0x2099,
    gestures: [1, 2, 3, 5, 14, 26, 27, 28, 35, 36, 37, 38, 73, 82],
  },
  villager: {
    behaviours: 302, pose: 1, first: 19006, usual: [1, 2, 3], animations: 0x1469, tables: 0x2199,
    gestures: [1, 2, 3, 4, 8, 9, 11, 14, 16, 18, 23],
  },
  animal: {
    behaviours: 303, pose: 1, first: 22007, usual: [1], animations: 0x1479, tables: 0x2299,
    gestures: [1, 2, 3, 4, 9, 11, 14, 16, 18],
  },
  helper: {
    behaviours: 304, pose: 1, first: 21010, usual: [1], up: 4, down: 1, animations: 0x1489, tables: 0x2399,
    gestures: [1, 2, 3, 4, 7, 8, 9, 14, 26, 29, 31],
  },
};
