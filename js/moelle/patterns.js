// What a player's pieces form on the board. The hints of the teacher are about that (teacher.js). All of it is found in
// the same order as in the program from 1996.

import { LINES, LINES_AT, NEIGHBOURS, isMill, mayLeap, movesOf, onBoard, play } from './rules.js';

const millsOf = ({ places }, player) => LINES.filter((line) => places[line[0]] === player && isMill(places, line));

// Lines with two of his pieces that the next move could make a mill: [{ line, gap }]. gap is the place that is free.
export function chances(position, player) {
  const { places, left } = position;
  const anywhere = left[player] > 0 || (mayLeap(position, player) && onBoard(position, player) > 2);
  return LINES.flatMap((line) => {
    const [gap] = line.filter((place) => places[place] === null);
    if (gap === undefined || line.some((place) => place !== gap && places[place] !== player)) return [];
    const reached = NEIGHBOURS[gap].some((place) => places[place] === player && !line.includes(place));
    return anywhere || reached ? [{ line, gap }] : [];
  });
}

// Whether a place is on one of these lines.
export function hasChanceAt(position, player, place) {
  return chances(position, player).some(({ line }) => line.includes(place));
}

// Two such lines that share a piece, so that the other player can only stop one of them: the places of both.
// place: only those that it belongs to.
export function forks(position, player, place = null) {
  const all = chances(position, player);
  return all.flatMap((one, i) => {
    const both = all.slice(i + 1).filter(({ line }) => line.some((at) => at !== one.gap && one.line.includes(at)))
      .map(({ line }) => [...new Set([...line, ...one.line])]);
    return both.filter((places) => place === null || places.includes(place)).slice(0, 1);
  });
}

// Mills that can't be opened, because there is no free place beside them: the places of the mill, and those around it.
export function shutMills(position, player) {
  return millsOf(position, player)
    .map((line) => [...new Set([...line, ...line.flatMap((place) => NEIGHBOURS[place])])])
    .filter((all) => all.every((place) => position.places[place] !== null));
}

// Double mills: a mill, and beside it a line that only lacks one piece of it. Moving that piece back and forth makes a
// mill every time. [{ places, piece, gap }]: both lines without the free place, the piece, and that place. For each
// mill, there is only the first one. place: only those that it belongs to.
export function doubleMills(position, player, place = null) {
  const { places } = position;
  return millsOf(position, player).flatMap((mill) => mill.flatMap((piece) => NEIGHBOURS[piece].flatMap((gap) => {
    const other = places[gap] === null && LINES_AT[gap].find((line) => (
      line.every((at) => at !== piece && (at === gap || places[at] === player))));
    return other ? [{ places: [...other.filter((at) => at !== gap), ...mill], piece, gap }] : [];
  })).filter((one) => place === null || one.gap === place || one.places.includes(place)).slice(0, 1));
}

// The first place where a player could make a mill with his next move, or null.
export function millPlace(position, player) {
  const move = movesOf(position, player).find((one) => play({ ...position, player }, one).mill);
  return move ? move.to : null;
}

// What a move has led to, for the player who has made it: { opened, fork, double }.
//   opened   the place that he has left, if a move back there could make a mill (again), or null
//   fork     the places of a fork, or null
//   double   a double mill, or null
export function traitsOf({ player, from, to, after }) {
  const moved = from !== null && to !== null, [fork = null] = forks(after, player);
  const [double = null] = doubleMills(after, player);
  if (double) {
    // Where its piece can go to make a mill. If there are several places, the original doesn't always take the first.
    double.gap = chances(after, player).find(({ gap }) => NEIGHBOURS[double.piece].includes(gap)).gap;
  }
  return { opened: moved && hasChanceAt(after, player, from) ? from : null, fork, double };
}
