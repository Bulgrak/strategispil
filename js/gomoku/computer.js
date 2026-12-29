// The computer player of the game from 1996: the same way of judging places, and the same ten levels. It doesn't look
// ahead. It only asks what a stone in each free place would be worth, to itself and to the other player.

import { ROW, WAYS, columnOf, placeAt, rowOf, stones } from './rules.js';
import { below, shuffled } from '../chance.js';

// Per level: how often it plays just anywhere near the other stones, how often it only looks at places that win if
// there are any (both in percent), and how much less than the best a place may be worth.
const LEVELS = [
  [40, 20, 9], [35, 15, 9], [30, 12, 8], [25, 10, 7], [20, 9, 7],
  [15, 8, 6], [10, 6, 4], [8, 4, 3], [5, 2, 2], [0, 0, 0],
];
const OPENING = 3;                     // with fewer stones than that, it always plays the best place
const TRIES = 1500;

const WIN = 98, SURE = 80, NEARLY = 70, FOUR = 20, THREE = 10, TWO = 5;

// Returns the place to play. level: 1 to 10.
export function chooseMove(position, level) {
  const { places, player } = position, [careless, greedy, tolerance] = LEVELS[level - 1];
  const opening = stones(position, player) < OPENING;
  if (below(100) < (opening ? 0 : careless)) return anywhere(position);
  const free = [...places.keys()].filter((place) => places[place] === null).map((place) => {
    const own = worth(position, player, place), theirs = worth(position, 1 - player, place) - 1;
    return { place, wins: own >= WIN, most: Math.max(own, theirs), least: Math.min(own, theirs) };
  });
  const all = shuffled(free).sort((one, two) => two.most - one.most || two.least - one.least), [best] = all;
  const win = last(all, ({ wins }) => wins), only = win > 0 && below(100) < greedy ? win : all.length;
  // Up to the last one that is good enough. Those before it are taken for good, too, even if they do less for one side.
  const good = all.slice(0, 1 + last(all.slice(0, only), ({ most, least }) => (
    (most < best.most ? best.most - most : best.least - least) <= tolerance)));
  const chosen = good.length > 1 ? below(good.length) : 0;
  return good[opening ? 0 : chosen].place;
}

// The number of the last one for which something is true, or -1. Not every browser from 2022 has findLastIndex.
function last(all, is) { return all.map(is).lastIndexOf(true); }

// What a stone of this player in a free place would be worth.
export function worth(position, player, place) {
  const lines = WAYS.map((way) => lineAt(position, player, place, way)).filter((line) => line.length >= ROW);
  const count = (is) => lines.filter(is).length;
  const most = lines.map(mostOf), have = (number) => count((_, i) => most[i] === number);
  const fours = have(4), value = have(5) ? WIN
    : count((line) => line.includes('.oooo.')) || fours > 1 ? SURE
      : count((line) => line.includes('.ooo.')) + fours > 1 ? NEARLY
        : fours * FOUR + have(3) * THREE + have(2) * TWO;
  return value && !isNear(position, place) ? value : value + 1;
}

// The line through a place as far as this player could use it, up to four places each way: 'o' for his stones and the
// new one, '.' for free places.
function lineAt({ size, places }, player, place, [across, down]) {
  const side = (step) => {
    let line = '';
    for (let i = 1; i < ROW; i++) {
      const at = placeAt(size, columnOf(size, place) + i * step * across, rowOf(size, place) + i * step * down);
      if (at === null || places[at] === 1 - player) break;
      line += places[at] === player ? 'o' : '.';
    }
    return line;
  };
  return `${[...side(-1)].reverse().join('')}o${side(1)}`;
}

// How many stones there are in the best five places side by side.
function mostOf(line) {
  let most = 0;
  for (let i = 0; i + ROW <= line.length; i++) {
    most = Math.max(most, [...line.slice(i, i + ROW)].filter((sign) => sign === 'o').length);
  }
  return most;
}

// Whether there is a stone right beside a place.
function isNear({ size, places }, place) {
  return WAYS.some(([across, down]) => [-1, 1].some((step) => {
    const at = placeAt(size, columnOf(size, place) + step * across, rowOf(size, place) + step * down);
    return at !== null && places[at] !== null;
  }));
}

// Any free place beside a stone, where somebody could still get five in a row.
function anywhere(position) {
  const { size, places } = position;
  for (let tries = TRIES; ;) {
    const place = below(size) * size + below(size);
    if (places[place] !== null) continue;
    if (tries-- === 0) return place;
    const hasRoom = (player) => WAYS.some((way) => lineAt(position, player, place, way).length >= ROW);
    if (isNear(position, place) && (hasRoom(0) || hasRoom(1))) return place;
  }
}
