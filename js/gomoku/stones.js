// What the stones of Go-Moku look like, and how they come and go. The old man's open like flowers, and in the end, the
// wind takes the petals away. The geisha's are butterflies. The dragon's come with sparks, and go with fireworks. What
// a stone does is a list of steps, one after another:
//   ms, show(ms)    how long it takes, and what one sees after so many milliseconds: [picture, where its middle is], or
//                   null
//   sound           the one that starts with it

import { below, oneOf } from '../chance.js';
import { pause, straight, thrown } from '../ways.js';
import { SIZES } from './rules.js';

const LIGHT = 1000, FLASH = 300;       // ms that a stone or a place is lit, and a stone that has just come

const range = (first, count) => Array.from({ length: count }, (_, i) => first + i);

// Pictures that follow each other on a way (see ways.js), so many ms each, over and over; or once, in one spot.
const along = (way, pictures, every) => (
  { ms: way.ms, show: (ms) => [pictures[Math.floor(ms / every) % pictures.length], way.at(ms / way.ms)] });
const inTurn = (spot, pictures, every) => along(pause(spot, pictures.length * every), pictures, every);
const still = (spot, picture, ms) => inTurn(spot, [picture], ms);

// Each kind has
//   looks           for each player: { still, lit }, the pictures for the smallest board. Those for larger ones follow
//   come(look, spot, { size, hand })
//                   the steps when the opponent puts a stone there. hand: where his hand is
//   leave(look, spot, data)
//                   the steps when the board is cleared
// Here, look has the pictures for the size of the board.

// The flower's pictures, for each size of the board.
const LARGE = range(29171, 5), MIDDLE = range(29176, 4), SMALL = range(29180, 4), TINY = range(29184, 4);
const FLOWERS = [LARGE, LARGE, MIDDLE, MIDDLE, MIDDLE, SMALL, SMALL, SMALL, TINY, TINY];
// Its petals in the wind are animations from the data file, one picture in each frame. They begin at this point.
const PETALS = [29000, 29001, 29002], START = [390, 220];

const flowers = {
  looks: [{ still: 29030, lit: 29090 }, { still: 29040, lit: 29100 }],

  come: ({ lit }, spot, { size }) => [inTurn(spot, FLOWERS[SIZES.indexOf(size)], 200), still(spot, lit, FLASH)],

  leave(look, [x, y], data) {
    const petals = data.animation(oneOf(PETALS)).filter(({ parts }) => parts.length).map(({ ms, parts: [part] }) => {
      const { width, height } = data.picture(part.picture);
      return still([x - START[0] + part.x + (width >> 1), y - START[1] + part.y + (height >> 1)], part.picture, ms);
    });
    return [{ ms: below(400), show: () => null, sound: 29026 }, ...petals];
  },
};

const SPEED = 7, FAR = 600;            // of a butterfly: ms per pixel, and how many pixels it flies away in the end
// The first of the two pictures of those that fly away in this direction.
const UP_LEFT = [29154, 29162, 29224, 29226], UP_RIGHT = [29156, 29158, 29230], DOWN = [29160, 29228];

const butterflies = {
  looks: [{ still: 29050, lit: 29120 }, { still: 29060, lit: 29110 }],

  come: (look, spot, { hand }) => [
    { ...along(fluttering(straight(hand, spot, SPEED)), range(29150, 4), 100), sound: 29011 },
    inTurn(spot, range(29221, 3), 100),
  ],

  leave({ still: number }, [x, y], data) {
    const angle = below(360) * Math.PI / 180;
    const across = Math.trunc(FAR * Math.cos(angle)), down = Math.trunc(FAR * Math.sin(angle));
    const pictures = range(oneOf(down > 0 ? DOWN : across > 0 ? UP_RIGHT : UP_LEFT), 2);
    // In the original, too, they start where the picture of the stone has its upper left corner.
    const { width, height } = data.picture(number), left = x - (width >> 1), top = y - (height >> 1);
    const way = thrown([left, top], [left + across, top + down], 0, SPEED);
    return [{ ...along(way, pictures, 100), sound: 29012 }];
  },
};

// Lets something flutter on its way: every so many ms, it is beside it in another direction, across and down by at most
// so many percent of the way that it has gone since then.
const OFTEN = 50, BESIDE = [55, 110];
function fluttering({ ms: whole, at }) {
  const offs = range(0, Math.ceil(whole / OFTEN)).map(() => (
    BESIDE.map((most) => (below(2 * most + 1) - most) / 100)));
  return {
    ms: whole,
    at(share) {
      const ms = share * whole, now = at(share), before = at(Math.max(0, ms - OFTEN) / whole);
      const off = offs[Math.min(offs.length - 1, Math.floor(ms / OFTEN))];
      return now.map((place, i) => place + off[i] * (place - before[i]));
    },
  };
}

const sparks = {
  looks: [{ still: 29070, lit: 29140 }, { still: 29080, lit: 29130 }],
  come: ({ lit }, spot) => [{ ...inTurn(spot, range(29215, 6), 200), sound: 29014 }, still(spot, lit, FLASH)],
  leave({ still: number }, [x, y], data) {
    // Fireworks. In the original, too, they are a pixel further right if the squares have an odd width.
    const spot = [x + (data.picture(number).width & 1), y];
    return [{ ...inTurn(spot, range(29199 + 4 * below(4), 4), 300), sound: oneOf([null, 29013, 29021]) }];
  },
};

export const KINDS = { flowers, butterflies, sparks };

// A stone that lights up; one that comes in a game for experts, or when a move is made again; and the light on a place
// without a stone.
export const shine = ({ lit }, spot) => [still(spot, lit, LIGHT)];
export const flash = ({ lit }, spot) => [still(spot, lit, FLASH)];
export const glow = (spot, size) => (
  [inTurn(spot, range(29194, 3), 200), still(spot, size < 14 ? 29198 : 29197, LIGHT)]);
