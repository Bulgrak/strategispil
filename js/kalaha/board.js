// The stones on Kalaha's board: where each of them lies, how they fly, and what lights up. The rules (rules.js) say
// how a move goes. The board shows it when its turn has come (see director.js), so it can be a little behind.

import { below } from '../chance.js';
import { lengthOf, placeOn } from '../ways.js';
import { Counter, LEFT, RIGHT } from './counter.js';
import { across, slide, sowing, toStore, upAndDown } from './flights.js';
import { placeInHole, placeInStore } from './places.js';
import { HOLES, STORES, isStore, ownerOf, totals } from './rules.js';
import { MANY } from './scenes.js';

// What the board's behaviours in the game's tables mean. Several numbers mean the same here. Those that are
// missing do nothing.
const BEHAVIOURS = {
  1205002: 'lightPlayable',
  1205003: 'move', 1205004: 'move', 1205008: 'move', 1205011: 'move',
  1205005: 'setUp',
  1205006: 'capture', 1205007: 'capture',
  1205009: 'pointToPlay', 1205010: 'pointToRules',
  1205012: 'lightStore',
  1205013: 'collectRest', 1205014: 'collectRest', 1205018: 'collectRest', 1205019: 'collectRest',
  1205015: 'countUp',
  1205017: 'lightFirst', 1205020: 'lightFirst', 1205022: 'lightSecond',
  1205021: 'showInterview',
};

const SPARKLES = [22139, 22149, 22159, 22169, 22179], SPARKLE = { ms: 200, width: 98, height: 106 };
const LIGHT = 1000;                            // ms that a store or a button of the toolbar lights up
const PICK_UP = { few: 22015, many: 22016 };   // sounds
const DROP = [22017, 22018, 22019, 22020];     // the last one is for a hole with many stones
const EVERY = 10;                              // before a game, one hears only every tenth stone
const STORE_WIDTH = 25;                        // how far from the line of its stones a store reaches
const RISE = 7;

export class Board {
  // expert(): whether stones jump instead of flying. playable(): the holes that may be played now. pointTo(button,
  // ms): lets a button of the toolbar light up. interview(film): shows it.
  constructor({ data, clock, sound }, scene, { expert, playable, pointTo, interview }) {
    Object.assign(this, { clock, sound, scene, expert, playable, pointTo, interview });
    this.counter = new Counter({ data, clock }, (place) => this.count(place));
    this.stones = Array.from({ length: 14 }, () => []);    // of each place, also those on their way to it
    this.top = this.bottom = 0;                            // the layers in front and behind of all others (see toFront)
    this.flights = new Set();
    this.lights = [];
    this.pressed = null;              // a hole with a finger on it: its stones rise a little
    this.task = null;                 // what is going on: { end, done }
    this.silent = false;
  }

  // Shows a position at once. each: how many stones every hole had at the start. isEnd: whether that is the end of the
  // game, where all stones are in the stores.
  show(counts, each, isEnd = false) {
    const all = totals({ stones: counts });
    this.finish();
    this.put(isEnd ? counts.map((_, place) => (isStore(place) ? all[ownerOf(place)] : 0)) : counts, each);
    if (isEnd) this.showTotals(); else this.counter.dropTotals();
  }

  // Before a game, all its stones lie in the stores.
  gather(each) { this.put(this.stones.map((_, place) => (isStore(place) ? HOLES[0].length * each : 0)), each); }

  // Stones that can stay where they are do so, unless another kind is needed.
  put(counts, each) {
    const kind = this.kindFor(each);
    if (kind !== this.kind) for (const there of this.stones) there.length = 0;
    this.kind = kind;
    counts.forEach((count, place) => {
      this.stones[place].length = Math.min(this.stones[place].length, count);
      this.fill(place, count);
    });
  }

  // Puts the stones into a place that are missing there. All that lie there are in line then.
  fill(place, count) {
    const there = this.stones[place];
    while (there.length < count) there.push(this.newStone(place));
    this.toBack(this.lying(place).sort(byHeight));
  }

  // Many stones are smaller ones.
  kindFor(each) {
    const { few, many } = this.scene.stones;
    return each < MANY ? few : many;
  }

  // --- moves that are taken back or made again. All their stones fly at the same time. moves: see rules.js

  // Every stone flies back to the hole from which it came, those of the last move first. If that has ended the game,
  // those that were left in the holes come before them. They fly across the board for experts, too.
  takeBack(moves) {
    const { left } = endOf(moves);
    this.counter.dropTotals();
    for (const hole of left) this.shift(STORES[ownerOf(hole)], hole, { quick: false });
    for (const { player, hole, path, capture } of [...moves].reverse()) {
      const own = STORES[player], places = [...path];
      if (capture) {
        for (let i = 1; i < capture.count; i++) this.shift(own, capture.from[1]);
        places[places.length - 1] = own;                 // where the stone that captured them went in the end
      }
      for (const place of places.reverse()) this.shift(place, hole);
    }
  }

  // What is left at the end of the game slides into the stores, not only for experts.
  makeAgain(moves) {
    const { isEnd, left } = endOf(moves);
    for (const { player, hole, path, capture } of moves) {
      const own = STORES[player];
      path.forEach((place, i) => this.shift(hole, capture && i === path.length - 1 ? own : place));
      if (!capture) continue;
      for (let i = 1; i < capture.count; i++) this.shift(capture.from[1], own, { side: hole, which: Math.min });
    }
    for (const hole of left) this.shift(hole, STORES[ownerOf(hole)], { quick: true });
    if (isEnd) this.showTotals();
  }

  // One stone goes to another place: the lowest one, or the one that is highest now (Math.min). The more there will be,
  // the duller it sounds. side, quick: see send().
  shift(from, to, { side = from, which = Math.max, quick } = {}) {
    const there = this.stones[from], isHighest = which === Math.min;
    const heights = there.map((stone) => (isHighest ? this.spotOf(stone)[1] : stone.height));
    const [stone] = there.splice(heights.indexOf(which(...heights)), 1);
    this.send(stone, to, { side, quick, sound: soundOf(this.stones[to].length + 1) });
  }

  // Lets a stone go to a place while others do so, too. side: see across() in flights.js. quick: whether it slides in,
  // with its shadow, instead of flying across the board. sound: what one hears when it arrives, or null.
  send(stone, to, { side, quick = this.expert(), sound }) {
    const from = this.spotOf(stone), { x, y } = this.putDown(stone, to);
    const way = quick ? slide(stone.flying ? null : from, [x, y], to) : across(from, [x, y], side);
    stone.height = from[1];
    this.fly(stone, way, to, { isThere: true, hasShadow: quick, sound, landed: () => {
      this.lineUp(this.stones.findIndex((there) => there.includes(stone)));          // it may have to go on from there
    } });
  }

  // --- carrying out behaviours, for the director

  // details: what the event was about. done() is called at the end.
  perform(behaviour, details) {
    this.finish();
    this.task = { end() {}, done: details.done || (() => {}) };
    const what = BEHAVIOURS[behaviour];
    if (what) this[what](details); else this.complete();
  }

  // The same at once. One only hears that stones are picked up.
  settle(behaviour, details) {
    this.silent = true;
    this.perform(behaviour, { ...details, done: null });
    this.finish();
    this.silent = false;
  }

  // Brings what is going on to its end.
  finish() {
    const { silent } = this;
    this.silent = true;
    for (const flight of [...this.flights]) { flight.off(); this.land(flight); }
    if (this.task) this.complete();
    this.silent = silent;
  }

  complete() {
    const { task } = this;
    this.task = null;
    task.end();
    task.done();
  }

  // All stones that are there are in the store on their side at once. From there they fly into the holes, all at the
  // same time. The highest ones come first, and one hole after another gets its stones. If there are too few, the last
  // holes are full already.
  setUp({ each }) {
    this.counter.dropTotals();
    if (this.stones.every(({ length }) => !length)) this.gather(each);             // another scene has come
    this.kind = this.kindFor(each);
    const all = STORES.flatMap((store, player) => {
      const others = HOLES[player].flatMap((hole) => this.stones[hole].splice(0));
      for (const stone of others) this.putDown(stone, store);
      return [...this.stones[store].splice(0), ...others].sort(byHeight);
    });
    HOLES.flat().flatMap((hole) => Array(each).fill(hole)).slice(0, all.length).forEach((hole, i) => {
      this.send(all[i], hole, { side: STORES[0], sound: i % EVERY ? null : DROP[DROP.length - 1] });
    });
    for (const hole of HOLES.flat()) this.fill(hole, each);
  }

  // The highest stone goes to the nearest place. How it sounds there depends on how many stones have been there before
  // the move.
  move({ move: { player, hole, path } }) {
    const stones = this.stones[hole].splice(0).sort(byHeight), quick = this.expert();
    const sounds = path.map((target) => soundOf(this.stones[target].length));
    this.sound.play(stones.length > 2 ? PICK_UP.many : PICK_UP.few);
    stones.forEach((stone, i) => {
      const from = [stone.x, stone.y], target = path[i], { x, y } = this.putDown(stone, target);
      const way = quick ? slide(from, [x, y], target, i * 100) : sowing(player, hole % 7, i + 1, from, [x, y]);
      this.fly(stone, way, target, { sound: sounds[i] });
    });
  }

  // The stone that captures the others goes first.
  capture({ move: { player, capture: { from } } }) {
    this.sound.play(PICK_UP.many);
    this.collect(from, player);
  }

  // The stones that are left at the end belong to the player on whose side they are. In the game from 1996, one only
  // hears that they are picked up if there are some in the last hole.
  collectRest() {
    const left = HOLES.flat().filter((hole) => this.stones[hole].length);
    if (!left.length) { this.complete(); return; }
    if (HOLES.some((holes) => left.includes(holes[holes.length - 1]))) this.sound.play(PICK_UP.many);
    for (const hole of left) this.collect([hole], ownerOf(hole));
  }

  // All stones of these holes go to the player's store at the same time, in each hole the highest one first. For
  // experts, one after the other slides in.
  collect(holes, player) {
    const store = STORES[player];
    let i = 0;
    for (const hole of holes) {
      for (const stone of this.stones[hole].splice(0).sort(byHeight)) {
        const from = [stone.x, stone.y], { x, y } = this.putDown(stone, store);
        const way = this.expert() ? slide(from, [x, y], store, i++ * 100) : toStore(player, hole, from, [x, y]);
        this.fly(stone, way, store, { isThere: true, sound: soundOf(this.stones[store].length + 1) });
      }
    }
  }

  // The stones of both stores rise, fall back one after another, the highest one first, and are counted.
  countUp() {
    if (this.expert()) { this.showTotals(); this.complete(); return; }
    const counted = [0, 0];
    this.counter.showTotals(counted);
    this.play(PICK_UP.many);
    STORES.forEach((store, player) => {
      this.stones[store].splice(0).sort(byHeight).forEach((stone, i) => {
        const way = upAndDown([stone.x, stone.y], (i + 1) * 250);
        this.fly(stone, way, store, { keepsLayer: true, sound: soundOf(i + 1), landed: () => { counted[player]++; } });
      });
    });
  }

  showTotals() { this.counter.showTotals(STORES.map((store) => this.stones[store].length)); }

  lightPlayable() { this.light(this.playable(), SPARKLES.length * SPARKLE.ms); }

  lightFirst({ first = [] }) { this.light(first, SPARKLES.length * SPARKLE.ms); }

  lightSecond({ second = [] }) { this.light(second, SPARKLES.length * SPARKLE.ms); }

  lightStore({ move: { player } }) { this.light([STORES[player]], LIGHT); }

  pointToPlay() { this.pointTo('play', LIGHT); this.light([], LIGHT); }

  pointToRules() { this.pointTo('rules', LIGHT); this.light([], LIGHT); }

  showInterview({ film }) { this.complete(); this.interview(film); }

  // --- stones and lights

  // flying: how many flights it has still to make.
  newStone(place) { return this.putDown({ look: below(3), flying: 0 }, place); }

  // Finds a place in a hole or a store for a stone. height: how low it is among those that are there. If it comes
  // because a move is taken back or made again, or before a game, that is where it has been before (see send), until
  // all of them get in line.
  putDown(stone, place) {
    const where = this.scene.places[place];
    Object.assign(stone, isStore(place) ? placeInStore(where) : placeInHole(where, this.kind.grid, this.stones[place]));
    return Object.assign(stone, { height: stone.y });
  }

  // Lets a stone fly to where it has been put down. Until then, it lies where the way starts. One that is in the air
  // already arrives where it was going first. isThere: whether it already counts as one that lies there. hasShadow:
  // stones that take off have none, but one that has only just arrived has it all the same. sound: what one hears when
  // it gets there, or null. landed() is called then. The stone comes to the front, unless it keepsLayer.
  fly(stone, way, place, {
    isThere = false, hasShadow = this.expert(), keepsLayer = false, sound,
    landed = () => this.lineUp(place, isThere ? null : stone),
  }) {
    const { now } = this.clock, last = [...this.flights].filter((one) => one.stone === stone).pop();
    const start = last ? last.end : now, end = start + lengthOf(way);
    const flight = {
      stone, way, place, start, end, isThere, hasShadow: hasShadow || last !== undefined, sound, landed,
    };
    stone.flying++;
    this.stones[place].push(stone);
    flight.off = this.clock.after(end - now, () => this.land(flight));
    this.flights.add(flight);
    if (!keepsLayer) this.toFront([stone]);
  }

  land(flight) {
    this.flights.delete(flight);
    flight.stone.flying--;
    if (flight.sound) this.play(flight.sound);
    flight.landed();
    if (!this.flights.size && this.task) this.complete();
  }

  // Whether stones still fly because a move has been taken back or made again. The director knows nothing of that.
  get isBusy() { return this.flights.size > 0 && !this.task; }

  // Whether the picture can change at any moment.
  get isMoving() { return this.flights.size > 0 || this.lights.length > 0 || this.counter.isMoving; }

  // The flight that a stone is on, or waits for, if there is one.
  flightOf(stone) { return [...this.flights].find((one) => one.stone === stone); }

  // Where a stone is now.
  spotOf(stone, flight = this.flightOf(stone)) {
    return flight ? placeOn(flight.way, this.clock.now - flight.start) : [stone.x, stone.y];
  }

  // When a stone lands in the savannah or in the village, the stones of that place get in line, by the heights that
  // they have now, and go behind everything else, also those that are still flying there. But the newest one, if it has
  // been sown, stays in front of everything until another one comes.
  lineUp(place, newest = null) {
    if (!this.scene.sorts) return;
    const there = this.present(place).filter((stone) => stone !== newest);
    for (const stone of there) stone.height = this.spotOf(stone)[1];
    this.toBack(there.sort((one, other) => one.height - other.height));
  }

  // What is in front of what: the higher the layer of a stone or of the display on the right, the further in front it
  // is. Stones whose layer is below 0 are behind the figures. stones: from back to front.
  toBack(stones) { for (const stone of [...stones].reverse()) stone.layer = --this.bottom; }

  // If the display stands open, it stays in front of them.
  toFront(stones) {
    for (const stone of stones) stone.layer = ++this.top;
    if (this.counter.isOpen) this.counter.layer = ++this.top;
  }

  lying(place) { return this.stones[place].filter(({ flying }) => !flying); }

  // The stones that already count as those of a place. Those that are sown do when they arrive. If they are captured or
  // left at the end, if a move is taken back or made again, and before a game, all of them do at once.
  present(place) {
    const late = [...this.flights].filter((flight) => flight.place === place && !flight.isThere);
    return this.stones[place].filter((stone) => !late.some((flight) => flight.stone === stone));
  }

  // For the counter.
  count(place) { return this.present(place).length; }

  // Lights up holes or a store for a while.
  light(places, ms) {
    this.lights = places.map((place) => ({ place, since: this.clock.now }));
    const off = this.clock.after(ms, () => this.complete());
    this.task.end = () => { off(); this.lights = []; };
  }

  play(sound) { if (!this.silent) this.sound.play(sound); }

  // --- what it looks like, and where it is

  // The part that lies behind the figures: most stones at rest, and under them the store that lights up.
  back() {
    const stores = this.lights.filter(({ place }) => isStore(place)).map(({ place }) => this.scene.light[place]);
    return [...stores.map(([picture, x, y]) => ({ picture, x, y })), ...this.draw((layer) => layer < 0)];
  }

  // The part in front of them: stones that have set out, the displays, and holes that light up. The display on the left
  // never comes to the front.
  front() {
    const { now } = this.clock, { layer: display } = this.counter;
    return [
      ...this.counter.partsOf(LEFT),
      ...this.draw((layer) => layer > 0 && layer < display),
      ...this.counter.partsOf(RIGHT),
      ...this.draw((layer) => layer > display),
      ...this.lights.filter(({ place }) => !isStore(place)).map(({ place, since }) => {
        const [x, y] = this.middleOf(place), i = Math.floor((now - since) / SPARKLE.ms);
        return {
          picture: SPARKLES[Math.min(i, SPARKLES.length - 1)], x: x - SPARKLE.width / 2, y: y - SPARKLE.height / 2,
        };
      }),
    ];
  }

  // The stones in some of the layers, from back to front.
  draw(isMeant) {
    const { now } = this.clock, raised = this.pressed === null ? [] : this.stones[this.pressed];
    return this.stones.flat().filter(({ layer }) => isMeant(layer)).sort(byLayer).map((stone) => {
      const flight = this.flightOf(stone), [x, y] = this.spotOf(stone, flight).map(Math.round);
      const picture = this.kind.picture + stone.look * 2;
      if (!flight) return { picture, x, y: y - (raised.includes(stone) ? RISE : 0) };
      return { picture: picture - (flight.hasShadow || now < flight.start ? 0 : 1), x, y };
    });
  }

  middleOf(place) { return this.scene.places[place].slice(4); }

  // The hole or store at a point of the picture, or null. near: how far beside it still counts.
  at(x, y, near = 0) {
    let found = null, least = near;
    this.scene.places.forEach(([x1, y1, x2, y2], place) => {
      const away = isStore(place) ? distance(x, y, x1, y1, x2, y2) - STORE_WIDTH
        : Math.max(x1 - x, x - x2, y1 - y, y - y2);
      if (away <= least) { least = away; found = place; }
    });
    return found;
  }
}

// Whether the last of these moves ends the game, and the holes of the stones that are left then, one for each stone.
function endOf(moves) {
  const { after: { stones }, empty } = moves[moves.length - 1], isEnd = empty !== null;
  return { isEnd, left: isEnd ? HOLES.flat().flatMap((hole) => Array(stones[hole]).fill(hole)) : [] };
}

// The more stones there are, the duller it sounds when one lands.
function soundOf(count) { return DROP[Math.min(DROP.length - 1, Math.ceil(Math.log2(Math.max(1, count))))]; }

const byHeight = (one, other) => one.y - other.y;          // from top to bottom
const byLayer = (one, other) => one.layer - other.layer;   // from back to front

// From a point to a line between two others.
function distance(x, y, x1, y1, x2, y2) {
  const [wide, high] = [x2 - x1, y2 - y1], part = ((x - x1) * wide + (y - y1) * high) / (wide * wide + high * high);
  const nearest = Math.max(0, Math.min(1, part));
  return Math.hypot(x - x1 - nearest * wide, y - y1 - nearest * high);
}
