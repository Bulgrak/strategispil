// The rules of Go-Moku, as the game from 1996 plays it. The board has 9 to 18 squares each way. Two players take turns
// to put a stone into one of them. Who has five or more side by side in a row has won: across, down or diagonally.

export const SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18], ROW = 5;

// The places have numbers, column by column: the first column has 0 to size - 1, from top to bottom.
export const placeAt = (size, column, row) => (
  column >= 0 && row >= 0 && column < size && row < size ? column * size + row : null);
export const columnOf = (size, place) => Math.floor(place / size);
export const rowOf = (size, place) => place % size;

// A position:
//   size     how many squares the board has each way
//   places   for each place the player whose stone is there, 0 or 1, or null
//   player   whose turn it is
export function newGame(size, player = 0) { return { size, places: Array(size * size).fill(null), player }; }

export function stones({ places }, player) { return places.filter((who) => who === player).length; }

export function mayPlay({ places }, place) { return places[place] === null; }

// The four ways in which a row can go.
export const WAYS = [[0, 1], [1, 0], [1, 1], [1, -1]];

// How far a player's stones go on from a place in one direction, without the place itself.
function reach({ size, places }, player, place, [across, down]) {
  let column = columnOf(size, place), row = rowOf(size, place), count = -1, at;
  do {
    count++;
    column += across;
    row += down;
    at = placeAt(size, column, row);
  } while (at !== null && places[at] === player);
  return count;
}

// Puts a stone on a free place. Returns
//   player, place
//   before   the position that it was put into
//   after    the new position
//   winner   null, or the player if he has five in a row now
//   over     whether the game is over: somebody has won, or all places are taken
export function play(position, place) {
  const { player } = position, places = [...position.places];
  places[place] = player;
  const after = { ...position, places, player: 1 - player };
  const won = WAYS.some(([across, down]) => (
    reach(after, player, place, [across, down]) + reach(after, player, place, [-across, -down]) >= ROW - 1));
  return {
    player, place, before: position, after, winner: won ? player : null, over: won || !places.includes(null),
  };
}
