// The rules of Kalaha, as the game from 1996 plays it. The places are numbered the way the stones go:
//
//        12 11 10  9  8  7         holes of player 1
//    13                     6      stores: 13 is player 1's, 6 is player 0's
//         0  1  2  3  4  5         holes of player 0

export const HOLES = [[0, 1, 2, 3, 4, 5], [7, 8, 9, 10, 11, 12]];
export const STORES = [6, 13];

export function isStore(place) { return place === 6 || place === 13; }
export function ownerOf(place) { return place <= 6 ? 0 : 1; }
export function opposite(hole) { return 12 - hole; }

// A position: the stones in every place, and whose turn it is.
export function newGame(stones, player = 0) {
  return { stones: Array.from({ length: 14 }, (_, place) => (isStore(place) ? 0 : stones)), player };
}

export function playable({ stones, player }) { return HOLES[player].filter((hole) => stones[hole] > 0); }

// Plays the stones of a hole. Returns
//   player, hole
//   after    the new position
//   path     where the stones go, one after another
//   capture  null, or { from: [the last stone's hole, the opposite hole], store, count }
//   again    whether the same player has another turn
//   empty    null, or the player whose side is empty: the game is over then
export function play(position, hole) {
  const { player } = position, stones = [...position.stones], store = STORES[player], path = [];
  let place = hole, left = stones[hole];
  stones[hole] = 0;
  while (left > 0) {
    place = (place + 1) % 14;
    if (place === STORES[1 - player]) continue;      // the other player's store is passed by
    stones[place]++;
    path.push(place);
    left--;
  }

  let capture = null;
  if (!isStore(place) && ownerOf(place) === player && stones[place] === 1 && stones[opposite(place)] > 0) {
    capture = { from: [place, opposite(place)], store, count: 1 + stones[opposite(place)] };
    stones[store] += capture.count;
    stones[place] = stones[opposite(place)] = 0;
  }
  const again = place === store, empty = [player, 1 - player].filter((who) => emptySide(stones, who));
  return {
    player, hole, path, capture, again,
    after: { stones, player: again ? player : 1 - player },
    empty: empty.length ? empty[0] : null,
  };
}

// Plays these holes one after another. Returns the moves, or null if they don't lead to these stones.
export function playAll(position, holes, stones) {
  const moves = [];
  for (const hole of holes) {
    if (!playable(position).includes(hole)) return null;
    moves.push(play(position, hole));
    position = moves[moves.length - 1].after;
  }
  return position.stones.join() === stones.join() ? moves : null;
}

export function emptySide(stones, player) { return HOLES[player].every((hole) => stones[hole] === 0); }

// The stones of both players. Those left in the holes at the end belong to the player on whose side they are.
export function totals({ stones }) {
  return [0, 1].map((who) => stones[STORES[who]] + HOLES[who].reduce((sum, hole) => sum + stones[hole], 0));
}
