// The rules of Mølle (nine men's morris), as the game from 1996 plays it. The places are numbered along the three
// squares, each clockwise from its top left corner:
//
//     0 ----------- 1 ----------- 2
//     |   8 ------- 9 ------ 10   |
//     |   |   16 - 17 - 18    |   |
//     7 - 15 - 23       19 - 11 - 3
//     |   |   22 - 21 - 20    |   |
//     |  14 ------ 13 ------ 12   |
//     6 ----------- 5 ----------- 4

export const PLACES = 24, PIECES = 9;

// The lines on which three pieces make a mill. (Lines and places are in the order in which the original goes through
// them. Often it takes the first one that fits.)
export const LINES = [
  [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
  [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
  [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];
const ACROSS = [0, 2, 4, 6, 8, 10, 13, 15].map((i) => LINES[i]);

// The two lines of each place: first the one that goes across, then the one that goes down.
export const LINES_AT = Array.from({ length: PLACES }, (_, place) => {
  const own = LINES.filter((line) => line.includes(place));
  return ACROSS.includes(own[0]) ? own : own.reverse();
});

// The places beside each place, along the lines.
export const NEIGHBOURS = Array.from({ length: PLACES }, (_, place) => LINES.flatMap((line) => {
  const at = line.indexOf(place);
  return at < 0 ? [] : [line[at - 1], line[at + 1]].filter((other) => other !== undefined);
}).sort((a, b) => a - b));

// A position:
//   places   for each place the player whose piece is there, 0 or 1, or null
//   left     how many pieces each player still has to put on the board
//   lost     how many the other one has taken from each
//   leap     whether somebody with only three pieces left may move to any place
//   player   whose turn it is
//   takes    whether he has just made a mill, and now takes a piece from the other one
export function newGame(leap = false, player = 0) {
  return {
    places: Array(PLACES).fill(null), left: [PIECES, PIECES], lost: [0, 0], leap, player, takes: false,
  };
}

// How many pieces a player has on the board.
export function onBoard({ left, lost }, player) { return PIECES - left[player] - lost[player]; }

export function mayLeap(position, player) { return position.leap && onBoard(position, player) <= 3; }

export function isMill(places, line) {
  const [a, b, c] = line;
  return places[a] !== null && places[a] === places[b] && places[a] === places[c];
}

export function inMill(places, place) { return LINES_AT[place].some((line) => isMill(places, line)); }

// The pieces that may be taken from a player: those outside his mills, or any if all of them are in one.
export function takeable({ places }, player) {
  const own = [...places.keys()].filter((place) => places[place] === player);
  const free = own.filter((place) => !inMill(places, place));
  return free.length ? free : own;
}

// A move: { from, to }. from is null for a piece that isn't on the board yet, to for one that is taken away.

// What a player could do if it were his turn to put a piece on the board or to move one.
export function movesOf(position, player) {
  const { places, left } = position, free = [...places.keys()].filter((place) => places[place] === null);
  if (left[player] > 0) return free.map((to) => ({ from: null, to }));
  const leaps = mayLeap(position, player);
  return [...places.keys()].filter((place) => places[place] === player).flatMap((from) => (
    (leaps ? free : NEIGHBOURS[from].filter((to) => places[to] === null)).map((to) => ({ from, to }))));
}

// All that the player whose turn it is can do.
export function moves(position) {
  const { player, takes } = position;
  return takes ? takeable(position, 1 - player).map((from) => ({ from, to: null })) : movesOf(position, player);
}

// Makes a move. Returns
//   player, from, to
//   mill     null, or the three places of the mill that he has made: he takes a piece then
//   before   the position that it was made in
//   after    the new position
//   winner   null, or the player who has won: the other one has only two pieces left, or can't move any of them
export function play(position, { from, to }) {
  const { player } = position, other = 1 - player;
  const after = {
    ...position, places: [...position.places], left: [...position.left], lost: [...position.lost], takes: false,
  };
  if (from === null) after.left[player]--; else after.places[from] = null;
  if (to === null) after.lost[other]++; else after.places[to] = player;
  const mill = to === null ? null : LINES.find((line) => line.includes(to) && isMill(after.places, line)) || null;
  if (mill) after.takes = true; else after.player = other;
  return { player, from, to, mill, before: position, after, winner: !mill && hasLost(after, other) ? player : null };
}

// Whether a player has lost, now that it is his turn.
function hasLost(position, player) {
  return position.left[player] === 0 && (onBoard(position, player) < 3 || !movesOf(position, player).length);
}
