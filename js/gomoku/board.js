// The stones on Go-Moku's board: which are there, how they come and go, and what lights up. The rules (rules.js) say
// how a move goes. The board shows it when its turn has come (see director.js), so it can be a little behind.

import { Performer } from '../performer.js';
import { centred } from '../stage.js';
import { distance } from '../ways.js';
import { SIZES, columnOf, placeAt, rowOf } from './rules.js';
import { KINDS, flash, glow, shine } from './stones.js';

// What the board's behaviours in the game's tables mean. Those that are missing do nothing.
const BEHAVIOURS = {
  1105004: 'move', 1105005: 'clear',
  1105009: 'pointToPlay', 1105010: 'pointToRules',
  1105019: 'showInterview',
  1105021: 'lightSecond', 1105022: 'lightSecond',
};
// The others light up what an event is about: five in a row, the places that a hint means, and so on.
for (const number of [7, 8, 12, 13, 14, 15, 16, 17, 18, 20, 23]) BEHAVIOURS[1105000 + number] = 'lightFirst';
const LASTING = ['move', 'clear'];     // these leave something behind

const LIGHT = 1000;                    // ms that a button of the toolbar lights up
const PUT = 29010;                     // the sound of a stone that a player puts on the board

export class Board extends Performer {
  // expert(): whether stones appear and go at once. hand(): where the opponent's hand is, if his stones come from
  // there. pointTo(button, ms): lets a button of the toolbar light up. interview(film): shows it.
  constructor({ data, clock, sound }, scene, { expert, hand, pointTo, interview }) {
    super(clock, BEHAVIOURS, LASTING);
    Object.assign(this, { data, sound, scene, expert, hand, pointTo, interview, kind: KINDS[scene.stones] });
    const number = SIZES.indexOf(scene.size);
    this.looks = this.kind.looks.map(({ still, lit }) => ({ still: still + number, lit: lit + number }));
    // By their places: { player, look, spot, step, since, isComing, quick }. step: what it is doing, since when. quick:
    // whether it has been put there in a game for experts; then it goes at once, too.
    this.stones = new Map();
    this.passing = [];                 // what goes away again: stones that leave, and lights on empty places
    this.held = null;                  // a stone that is about to be put on the board: { player, spot }
  }

  // Shows a position at once. isLit: whether stones that weren't there before are lit for a moment.
  show({ places }, isLit = false) {
    this.finish();
    places.forEach((player, place) => {
      const there = this.stones.get(place);
      if (player === null) this.stones.delete(place);
      if (player === null || (there && there.player === player)) return;
      const stone = this.set(place, player);
      if (isLit) this.run(stone, flash(stone.look, stone.spot));
    });
  }

  // A player puts a stone on the board himself.
  put(place, player) {
    this.set(place, player);
    this.sound.play(PUT);
  }

  // --- behaviours, see performer.js

  // The opponent's move: { player, place }.
  move({ move: { player, place } }) {
    const stone = this.set(place, player), { look, spot } = stone, { size } = this.scene;
    stone.isComing = true;
    this.run(stone, this.expert() ? flash(look, spot) : this.kind.come(look, spot, { size, hand: this.hand() }), () => {
      stone.isComing = false;
    });
  }

  // All stones leave.
  clear() {
    const all = [...this.stones.values()].filter(({ quick }) => !quick), heard = new Set();
    this.stones.clear();
    for (const { look, spot } of all) {
      // They all make the same noise. Once is enough.
      this.pass(this.kind.leave(look, spot, this.data).map(({ sound, ...step }) => {
        if (!sound || heard.has(sound)) return step;
        heard.add(sound);
        return { ...step, sound };
      }));
    }
  }

  lightFirst({ first = [] }) { this.light(first); }

  lightSecond({ second = [] }) { this.light(second); }

  light(places) {
    for (const place of places) {
      const stone = this.stones.get(place);
      if (stone) this.run(stone, shine(stone.look, stone.spot));
      else this.pass(glow(this.spotOf(place), this.scene.size));
    }
  }

  // These two are over at once. The light stays for a while.
  pointToPlay() { this.pointTo('play', LIGHT); }

  pointToRules() { this.pointTo('rules', LIGHT); }

  showInterview({ film }) { this.interview(film); }

  // --- stones

  set(place, player) {
    const stone = {
      player, look: this.looks[player], spot: this.spotOf(place), step: null, since: 0, isComing: false,
      quick: this.expert(),
    };
    this.stones.set(place, stone);
    return stone;
  }

  // Lets a stone, or whatever it is, do one step after another. end() is called after the last one.
  run(one, [step, ...others], end = () => {}) {
    one.step = step || null;
    if (!step) { end(); return; }
    const noise = step.sound && !this.silent ? this.sound.play(step.sound) : null;
    one.since = this.clock.now;
    this.last(step.ms, (cut) => {
      if (noise && cut) noise.stop();
      this.run(one, cut ? [] : others, end);
    });
  }

  // The same with something that is gone after it.
  pass(steps) {
    const one = { step: null, since: 0 };
    this.passing.push(one);
    this.run(one, steps, () => { this.passing.splice(this.passing.indexOf(one), 1); });
  }

  // Whether one can see that a stone is in this place, and not only how it comes.
  shows(place) { return this.stones.has(place) && !this.stones.get(place).isComing; }

  // --- places

  spotOf(place) {
    const { columns, rows, size } = this.scene;
    return [columns[columnOf(size, place)], rows[rowOf(size, place)]];
  }

  // The place at a point of the picture, or null if that is more than slack pixels beside the board.
  at([x, y], slack = 0) {
    const { columns, rows, size, apart } = this.scene, reach = Math.ceil(apart / 2);
    const inside = (at, middles) => Math.max(middles[0] - reach, Math.min(middles[size - 1] + reach, at));
    const near = [inside(x, columns), inside(y, rows)];
    if (distance(near, [x, y]) > slack) return null;
    const [column, row] = [columns, rows].map((middles, i) => (
      middles.findIndex((middle) => Math.abs(near[i] - middle) <= reach)));
    return placeAt(size, column, row);
  }

  // --- what it looks like

  // Stones that lie on the board are behind the figures. Whatever moves is in front of them.
  back() { return this.draw([...this.stones.values()].filter(({ isComing }) => !isComing)); }

  front() {
    const { held, looks, passing } = this, coming = [...this.stones.values()].filter(({ isComing }) => isComing);
    const parts = this.draw([...coming, ...passing]);
    if (held) parts.push(centred(this.data, looks[held.player].lit, held.spot));
    return parts;
  }

  draw(list) {
    const { data, clock: { now } } = this;
    return list.map(({ step, since, look, spot }) => (step ? step.show(now - since) : [look.still, spot]))
      .filter(Boolean).map(([picture, spot]) => centred(data, picture, spot));
  }
}
