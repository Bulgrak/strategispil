// The pieces on Mølle's board: where each of them is, how they move, and what lights up. The rules (rules.js) say how a
// move goes. The board shows it when its turn has come (see director.js), so it can be a little behind.

import { Performer } from '../performer.js';
import { centred, covers } from '../stage.js';
import { distance, pause, placeOn } from '../ways.js';
import { KINDS } from './pieces.js';
import { PIECES } from './rules.js';

// The behaviours for a player's own move, when he hasn't dragged the piece himself.
export const PUT = 1005014, LEAP = 1005015, SLIDE = 1005016;

// What the board's behaviours in the game's tables mean. Those that are missing do nothing.
const BEHAVIOURS = {
  1005002: 'lightPile', 1005003: 'lightMovable', 1005004: 'lightTakeable',
  1005009: 'pointToPlay', 1005010: 'pointToRules',
  1005011: 'move', 1005012: 'move', [PUT]: 'move', [LEAP]: 'move', [SLIDE]: 'move',
  1005017: 'clear',
  1005033: 'showInterview',
  1005038: 'lightSecond', 1005039: 'lightSecond',
  1005040: 'countDown',
};
// Most of them light up what an event is about: a mill, the piece that a hint means, and so on.
for (const number of [5, 6, 7, 8, 13, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 34, 35, 36, 37]) {
  BEHAVIOURS[1005000 + number] = 'lightFirst';
}
const LASTING = ['move', 'clear'];     // these leave something behind

// Where a piece can be, besides the 24 places of the board.
const PILE = 'pile', AWAY = 'away';

const LIGHT = 1000, LONG = 2000;       // ms that something lights up
const FLASH = 500;                     // the same for a move, for experts, who don't see the pieces on their way
// The light on a place without a piece. It grows, and then stays for a while.
const GLOWS = [15064, 15065, 15066, 15067], GROWING = 200;
// The barrel in the village: where it is, the shells in it, as usual and lit, and how many they are.
const BARREL = {
  area: [10, 378, 86, 462], x: 15, y: 386, few: 15077, many: 15081, fewLit: 15082, manyLit: 15083,
  number: { x: 41, y: 422, one: 15068 },
};

export class Board extends Performer {
  // expert(): whether pieces jump instead of moving. movable(), takeable(): the places of the pieces that can be moved
  // or taken now. next(): the player whose turn it is. pointTo(button, ms): lets a button of the toolbar light up.
  // interview(film): shows it.
  constructor({ data, clock, sound }, scene, { expert, movable, takeable, next, pointTo, interview }) {
    super(clock, BEHAVIOURS, LASTING);
    Object.assign(this, { data, sound, scene, expert, movable, takeable, next, pointTo, interview });
    this.kind = KINDS[scene.pieces];
    // From back to front. at: a place, PILE or AWAY. home, spot: the points where it lies in the pile, and where it
    // lies now; null if it can't be seen there. step, since: what it is doing. shines: it stays lit. isInFront:
    // whether it is in front of the figures, too.
    this.pieces = [0, 1].flatMap((player) => Array.from({ length: PIECES }, (_, number) => {
      const home = scene.piles[player] && scene.piles[player](number);
      return { player, number, at: PILE, home, spot: home, step: null, since: 0, shines: false, isInFront: false };
    }));
    this.glows = [];                   // places that light up: { place, since }
    this.barrelLit = false;
    this.fewer = 0;                    // how far the number on the barrel is ahead of what lies in it
    this.held = null;                  // a piece that is being dragged: { piece, spot }
    this.chosen = null;                // a piece that is to go to the place that is tapped next
    this.marked = [];                  // places and pieces that a finger is on
  }

  // Shows a position at once.
  show(position) {
    this.silent = true;
    this.goTo(position);
    this.finish();
    this.silent = false;
  }

  // Lets the pieces go to where they are in a position. Those that are right already stay where they are.
  goTo({ places, left, lost }) {
    this.finish();
    this.rest();
    for (const player of [0, 1]) {
      const ends = [...places.keys()].filter((place) => places[place] === player);
      ends.push(...Array(lost[player]).fill(AWAY), ...Array(left[player]).fill(PILE));
      const own = this.pieces.filter((piece) => piece.player === player).sort((one, two) => one.number - two.number);
      const moving = own.reverse().filter(({ at }) => !remove(ends, at)).reverse();        // the last ones stay
      for (const piece of moving.sort((one, two) => isOn(two.at) - isOn(one.at))) {
        // From the board, a piece goes to the nearest place. That is where it came from.
        const far = (end) => (
          isOn(end) && isOn(piece.at) ? distance(this.spotOf(end), this.spotOf(piece.at)) : Infinity);
        const end = ends.reduce((best, other) => (far(other) < far(best) ? other : best));
        remove(ends, end);
        this.send(piece, end, { flash: true });
      }
    }
  }

  // --- behaviours, see performer.js

  // A move: { player, from, to }. byFigure: whether the opponent behind the board makes it.
  move({ move: { player, from, to }, byFigure = false }) {
    const { chosen } = this, pile = this.pileOf(player);
    const piece = from !== null ? this.pieceAt(from) : pile.includes(chosen) ? chosen : pile[0];
    this.rest();
    this.send(piece, to === null ? AWAY : to, { byFigure, flash: to !== null || byFigure });
  }

  // All pieces go back to their piles.
  clear() {
    this.rest();
    for (const piece of [...this.pieces]) if (piece.at !== PILE) this.send(piece, PILE);
  }

  lightPile() {
    const player = this.next();
    if (this.scene.piles[player]) {
      for (const piece of this.pieces) if (piece.player === player && piece.at === PILE) this.shine(piece, LONG);
    } else {
      this.barrelLit = true;
      this.last(LONG, () => { this.barrelLit = false; });
    }
  }

  lightMovable() { this.light(this.movable()); }

  // They stay lit until the next click, whatever that is for.
  lightTakeable() { for (const place of this.takeable()) this.shine(this.pieceAt(place), LIGHT, true); }

  dim() { for (const piece of this.pieces) piece.shines = false; }

  lightFirst({ first = [] }) { this.light(first); }

  lightSecond({ second = [] }) { this.light(second); }

  light(places) {
    for (const place of places) {
      const piece = this.pieceAt(place);
      if (piece) { this.shine(piece, LIGHT); continue; }
      const glow = { place, since: this.clock.now };
      this.glows.push(glow);
      this.last((GLOWS.length - 1) * GROWING + LIGHT, () => { remove(this.glows, glow); });
    }
  }

  // The number on the barrel says already how many shells are left, while the woman's hand is still in it.
  countDown() { this.fewer = 1; }

  pointToPlay() { this.pointTo('play', LIGHT); this.last(LIGHT, () => {}); }

  pointToRules() { this.pointTo('rules', LIGHT); this.last(LIGHT, () => {}); }

  showInterview({ film }) { this.interview(film); }

  // --- pieces

  pieceAt(place) { return this.pieces.find(({ at }) => at === place); }

  spotOf(place) { return this.scene.places[place]; }

  // Whether one can see a piece at a place, and not only on its way there.
  shows(place) {
    const piece = this.pieceAt(place);
    return piece !== undefined && distance(this.draw(piece)[1], this.spotOf(place)) < 1;
  }

  // Before the next move: nothing is lit or chosen any more.
  rest() {
    this.chosen = null;
    this.fewer = 0;
    this.dim();
  }

  // Lets a piece go to a place, to its pile, or away. flash: whether experts, for whom it jumps, see it light up: where
  // it comes to on the board, or what it leaves.
  send(piece, end, { byFigure = false, flash = false } = {}) {
    const { kind } = this, look = kind.looks[piece.player], captured = piece.at === AWAY;
    const isLast = this.pileOf(piece.player).length === 1;
    const spot = end === AWAY ? null : end === PILE ? piece.home : this.spotOf(end);
    let steps = [];
    if (end === AWAY && !piece.spot) {
      // A game that was saved goes on, and the shell is still in the barrel. Nobody sees it leave.
    } else if (!this.expert()) {
      steps = end === AWAY ? kind.away(look, piece) : end === PILE ? kind.toPile(look, piece, spot)
        : kind.toBoard(look, piece, spot, { captured, byFigure, isLast });
    } else if (flash) {
      const where = isOn(end) ? spot : piece.spot;
      if (where) steps = [{ ...pause(where, FLASH), pictures: [look.lit], every: Infinity }];
    }
    this.raise(piece);
    Object.assign(piece, { at: end, spot });
    this.run(piece, steps, end === PILE);
  }

  // A piece that moves is in front of the others and of the figures. As soon as it lies on the board, it is behind all
  // of them: the Viking has his arm on it. Only one that has gone back to its pile stays in front.
  raise(piece) { remove(this.pieces, piece); this.pieces.push(piece); piece.isInFront = true; }

  lower(piece) { remove(this.pieces, piece); this.pieces.unshift(piece); piece.isInFront = false; }

  // Lets a piece do one step after another. staysInFront: also afterwards.
  run(piece, [step, ...others], staysInFront = false) {
    piece.step = step || null;
    if (!step) {
      if (!staysInFront) this.lower(piece);
      return;
    }
    const { sound, again } = step, noise = sound && !this.silent ? this.sound.play(sound, { again }) : null;
    piece.since = this.clock.now;
    this.last(step.ms, (cut) => {
      if (noise && (again || cut)) noise.stop();
      this.run(piece, cut ? [] : others, staysInFront);
    });
  }

  shine(piece, ms, stays = false) {
    piece.shines = stays;
    this.run(piece, this.kind.light(this.kind.looks[piece.player], piece.spot, ms, stays));
  }

  // --- a finger that drags a piece

  hold(piece, spot) { this.held = { piece, spot }; }

  // Puts it down: on a place of the board, or back where it was (null). It doesn't move there by itself.
  putDown(place) {
    const { piece } = this.held;
    this.held = null;
    if (place !== null) Object.assign(piece, { at: place, spot: this.spotOf(place) });
    if (isOn(piece.at)) this.lower(piece); else this.raise(piece);
    this.sound.play(this.kind.putDown);
  }

  // --- what it looks like

  // The part that lies behind the figures.
  back() { return this.piecesThatAre(false); }

  // Lights on places without a piece are in front of all that, and a piece that is being dragged in front of them.
  front() {
    const { held, clock: { now } } = this, above = this.glows.map(({ place, since }) => (
      [GLOWS[Math.min(GLOWS.length - 1, Math.floor((now - since) / GROWING))], this.spotOf(place)]));
    for (const place of this.marked) if (isOn(place)) above.push([GLOWS[GLOWS.length - 1], this.spotOf(place)]);
    if (held) above.push([this.kind.looks[held.piece.player].still, held.spot]);
    return [...this.barrel(), ...this.piecesThatAre(true), ...above.map((one) => centred(this.data, ...one))];
  }

  // Those in front of the figures, or those behind them. The one that is being dragged isn't among them.
  piecesThatAre(inFront) {
    const { held } = this, isSeen = (piece) => (piece.spot || piece.step) && !(held && held.piece === piece);
    return this.pieces.filter((piece) => piece.isInFront === inFront && isSeen(piece))
      .map((piece) => this.partOf(piece));
  }

  // Whether something of the board is in front of the figures at a point of the picture.
  covers([x, y]) { return this.front().some((part) => covers(this.data, part, x, y)); }

  // All pictures of a piece have their upper left corner where the one at rest has it, also larger and smaller ones. So
  // a coin that turns over staggers a little, as it does in the original.
  partOf(piece) {
    const [picture, spot] = this.draw(piece);
    return { ...centred(this.data, this.kind.looks[piece.player].still, spot), picture };
  }

  // The picture of a piece, and where it is: the middle that it has when it is at rest.
  draw(piece) {
    const { step, since, player, spot, shines } = piece, look = this.kind.looks[player], { now } = this.clock;
    const isLit = piece === this.chosen || this.marked.includes(piece);
    const { pictures, every } = step || { pictures: [shines ? look.bright || look.lit : look.still], every: Infinity };
    const ms = now - since, picture = isLit && !step ? look.lit : pictures[Math.floor(ms / every) % pictures.length];
    return [picture, step ? placeOn([step], ms) : spot];
  }

  barrel() {
    if (this.scene.piles[1]) return [];
    const { x, y, few, many, fewLit, manyLit, number } = BARREL, lit = this.barrelLit;
    const inside = this.pieces.filter(({ player, at, step }) => player === 1 && at === PILE && !step);
    const count = inside.length - this.fewer;
    return count < 1 ? [] : [
      ...(count > 1 ? [{ picture: lit ? manyLit : many, x, y }] : []),
      { picture: lit ? fewLit : few, x, y },
      { picture: number.one + count - 1, x: number.x, y: number.y },
    ];
  }

  // The pieces that a player still has to put on the board. The first one comes next.
  pileOf(player) {
    return this.pieces.filter((piece) => piece.player === player && piece.at === PILE)
      .sort((one, two) => one.number - two.number);
  }

  // How far each of them is from a point of the picture: [piece, distance]. Those in the barrel are all in one place.
  pile(player, point) {
    const all = this.pileOf(player);
    if (this.scene.piles[player]) return all.map((piece) => [piece, distance(piece.spot, point)]);
    const [left, top, right, bottom] = BARREL.area, [x, y] = point;
    const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
    return all.map((piece) => [piece, away]);
  }
}

// Whether that is a place of the board.
export function isOn(at) { return typeof at === 'number'; }

// Takes something off a list. Returns whether it was there.
function remove(list, item) {
  const at = list.indexOf(item);
  if (at >= 0) list.splice(at, 1);
  return at >= 0;
}
