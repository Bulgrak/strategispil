// What Mølle's pieces look like, and how they move: shells that walk, coins that fly, and stones that vanish and appear
// somewhere else. What a piece does is a list of steps, one after another:
//   ms, at(share)     how long it takes, and where the piece is meanwhile (see ways.js)
//   pictures, every   one picture after the other, so many milliseconds each, over and over
//   sound, again      the sound that starts with it, and whether it is repeated until the step is over

import { below } from '../chance.js';
import { distance, pause, straight, thrown } from '../ways.js';

const show = (place, ms, pictures, every = Infinity) => ({ ...pause(place, ms), pictures, every });
const noise = (place, picture, sound) => ({ ...show(place, 0, [picture]), sound });
const thrownHigh = (from, to, speed) => thrown(from, to, distance(from, to) / 2, speed);

// Each kind has
//   looks           for each player: { still, lit, ... }, and bright if it isn't as lit when it stays lit
//   putDown         the sound when a finger puts one down
//   toBoard(look, piece, to, { captured, byFigure, isLast }), toPile(look, piece, to), away(look, piece)
//                   the steps to a place of the board, back to the pile, and off the board when it is captured
//   light(look, spot, ms, stays)
//                   the steps when it lights up for so long, or to stay so afterwards
// piece: { player, spot }. spot is where it is, or null if it can't be seen: it is in the barrel, or it was captured
// and comes back because a move is taken back. byFigure: the opponent behind the board makes the move. isLast: it is
// the last one of its pile. All places are those of the middle that a piece has when it is at rest.

// The woman puts her shells down at the edge of the board. When she doesn't, they jump there out of the barrel, the
// last one from another place in it.
const EDGE = [188, 302], BARREL = [40, 395], FIRST_ONES = [35, 400], LAST_ONE = [58, 406];

export const shells = {
  looks: [
    { still: 15009, lit: 15039, walking: [15003, 15004] },
    { still: 15020, lit: 15038, walking: [15014, 15015] },
  ],
  putDown: 15012,

  toBoard(look, { player, spot }, to, { captured, byFigure, isLast }) {
    const there = [walk(look, spot || EDGE, to), noise(to, look.still, 15012)];
    if (captured) there[0] = walk(look, [player === 0 ? 400 + below(110) : 235 + below(20), 200], to);
    else if (!spot && !byFigure) {
      there.unshift({ ...jump(look, isLast ? LAST_ONE : FIRST_ONES, EDGE, 5), sound: 15011 });
    }
    return there;
  },

  toPile(look, { player, spot }, to) {
    if (!spot) return [];
    if (player === 0) return [walk(look, spot, to)];
    const beside = [182, 380], leap = { ...jump(look, beside, BARREL, 5), sound: 15011 };
    return [walk(look, spot, beside), leap, noise(BARREL, look.still, 15004)];
  },

  away(look, { player, spot }) {
    const x = player === 0 ? 400 + below(110) : 235 + below(20), aside = player === 0 ? 45 - below(30) : below(30) - 45;
    const from = [x, 232], fall = thrown(from, [x + aside, 233], 100 + below(10), 10);
    return [walk(look, spot, from), { ...fall, pictures: look.walking, every: 100, sound: 15013 }];
  },

  light: ({ lit }, spot, ms) => [show(spot, ms, [lit])],
};

const walk = ({ walking }, from, to) => (
  { ...straight(from, to, 7), pictures: walking, every: 100, sound: 15005, again: true });
const jump = ({ walking }, from, to, speed) => ({ ...thrownHigh(from, to, speed), pictures: walking, every: 100 });

export const coins = {
  looks: [
    { still: 15032, lit: 15041, turning: [15029, 15030, 15031, 15032] },
    { still: 15028, lit: 15040, turning: [15025, 15026, 15027, 15028] },
  ],
  putDown: 15027,

  toBoard: (look, { spot }, to) => (
    [fly(look, spot || [320 + below(150), 80 + below(40)], to), noise(to, look.still, 15027)]),

  toPile(look, piece, to) { return this.toBoard(look, piece, to); },

  away(look, { spot }) {
    const x = 430 + below(60), from = [x, 140], to = [x > spot[0] ? x + 60 : x - 60, 73];
    const fall = { ...turn(look, from, to), ...thrown(from, to, 60 + below(10), 4), sound: 15036 };
    return [fly(look, spot, from), noise(from, look.still, 15026), fall, noise(to, look.still, 15007)];
  },

  light: ({ lit }, spot, ms) => [show(spot, ms, [lit])],
};

// It turns over in the direction that it flies in.
const turn = ({ turning }, [x1], [x2]) => ({ pictures: x2 >= x1 ? turning : [...turning].reverse(), every: 25 });
const fly = (look, from, to) => ({ ...thrownHigh(from, to, 2), ...turn(look, from, to), sound: 15026, again: true });

export const stones = {
  looks: [
    { still: 15034, lit: 15043, bright: 15055, fading: [15062, 15063] },
    { still: 15033, lit: 15042, bright: 15054, fading: [15060, 15061] },
  ],
  putDown: 15031,

  toBoard: (look, { spot }, to) => [...vanish(look, spot), ...appear(look, to), noise(to, look.still, 15031)],

  toPile(look, { spot }, to) {
    const steps = [...vanish(look, spot), ...appear(look, to)];
    if (spot) steps[0].sound = 15032;
    return steps;
  },

  away: ({ fading }, { spot }) => [{ ...show(spot, 500, fading, 250), sound: 15032 }],

  light(look, spot, ms, stays) {
    const { still, lit, bright } = look;
    return stays ? [show(spot, 150, [lit]), show(spot, ms - 150, [bright])]
      : [...appear(look, spot), show(spot, ms - 450, [still])];
  },
};

const vanish = ({ fading }, spot) => (spot ? [show(spot, 300, fading, 150)] : []);
const appear = ({ lit, bright }, spot) => [show(spot, 450, [lit, bright, lit], 150)];

export const KINDS = { shells, coins, stones };
