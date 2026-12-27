// The stones on Kalaha's board: where each of them lies, how they fly, and what lights up. The rules (rules.js) say
// how a move goes. The board shows it when its turn has come (see director.js), so it can be a little behind.

import { below } from '../chance.js';
import { lengthOf, pause, placeOn } from '../ways.js';
import { hop, slide, sowing, toStore } from './flights.js';
import { placeInHole, placeInStore } from './places.js';
import { HOLES, STORES, isStore, opposite, ownerOf } from './rules.js';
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
};

const SPARKLES = [22139, 22149, 22159, 22169, 22179], SPARKLE = { ms: 200, width: 98, height: 106 };
const LIGHT = 1000;                            // ms that a store or a button of the toolbar lights up
const PICK_UP = { few: 22015, many: 22016 };   // sounds
const DROP = [22017, 22018, 22019, 22020];     // the last one is for a hole with many stones
const CLICK = 22000;
const STORE_WIDTH = 25;                        // how far from the line of its stones a store reaches
const RISE = 7;

export class Board {
  // counter: see counter.js. expert(): whether stones jump instead of flying. playable(): the holes that may be
  // played now. pointTo(button, ms): lets a button of the toolbar light up.
  constructor({ clock, sound }, scene, { counter, expert, playable, pointTo }) {
    Object.assign(this, { clock, sound, scene, counter, expert, playable, pointTo });
    this.stones = Array.from({ length: 14 }, () => []);    // of each place, also those on their way to it
    this.flights = new Set();
    this.lights = [];
    this.pressed = null;              // a hole with a finger on it: its stones rise a little
    this.task = null;                 // what is going on: { end, done }
    this.silent = false;
  }

  // Shows a position at once. each: how many stones every hole had at the start.
  show(counts, each) {
    this.finish();
    this.put(counts, each);
  }

  // Before a game, all its stones lie in the stores.
  gather(each) { this.put(this.stones.map((_, place) => (isStore(place) ? HOLES[0].length * each : 0)), each); }

  // Stones that can stay where they are do so, unless another kind is needed: many stones are smaller ones.
  put(counts, each) {
    const { few, many } = this.scene.stones, kind = each < MANY ? few : many;
    if (kind !== this.kind) for (const there of this.stones) there.length = 0;
    this.kind = kind;
    counts.forEach((count, place) => {
      const there = this.stones[place];
      there.length = Math.min(there.length, count);
      while (there.length < count) there.push(this.putDown({ look: below(3), flying: false }, place));
    });
    this.updateCounter();
  }

  // --- carrying out behaviours, for the director

  // details: what the event was about. done() is called at the end.
  perform(behaviour, details) {
    this.finish();
    this.task = { end() {}, done: details.done || (() => {}) };
    const what = BEHAVIOURS[behaviour];
    if (what) this[what](details); else this.complete();
  }

  // The same at once, and without a sound.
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

  // The stones fly from the stores into the holes, one into each, and again until none are left.
  setUp({ each }) {
    const holes = HOLES.flat(), count = holes.length * each, stores = STORES.map((store) => this.stones[store]);
    if (stores[0].length + stores[1].length !== count) this.gather(each);
    this.counter.show([0, 0]);
    const interval = Math.min(60, 2500 / count) / (this.expert() ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const hole = holes[i % holes.length], own = ownerOf(hole);
      const stone = stores[stores[own].length ? own : 1 - own].pop(), from = [stone.x, stone.y];
      const { x, y } = this.putDown(stone, hole);
      this.fly(stone, hop(from, [x, y - 50], [x, y]), hole, i * interval);
    }
  }

  move({ move: { player, hole, path } }) {
    const stones = this.stones[hole].splice(0), quick = this.expert();
    this.play(stones.length > 2 ? PICK_UP.many : PICK_UP.few);
    stones.forEach((stone, i) => {
      const from = [stone.x, stone.y], target = path[i], { x, y } = this.putDown(stone, target);
      this.fly(stone, quick ? slide([x, y], target, i * 100)
        : sowing(player, hole % 7, i + 1, from, [x, y], this.middleOf(target)), target);
    });
  }

  capture({ move: { player, capture: { from: [last] } } }) { this.collect([opposite(last), last], player); }

  // The stones that are left at the end belong to the player on whose side they are.
  collectRest() {
    const holes = [...this.stones.keys()].filter((place) => !isStore(place) && this.stones[place].length);
    if (holes.length) this.collect(holes, ownerOf(holes[0])); else this.complete();
  }

  // All stones of these holes go to the player's store.
  collect(holes, player) {
    const store = STORES[player], quick = this.expert();
    let i = 0;
    this.play(PICK_UP.many);
    for (const hole of holes) {
      for (const stone of this.stones[hole].splice(0).reverse()) {       // the ones on top go first
        const from = [stone.x, stone.y], { x, y } = this.putDown(stone, store), wait = i++ * 100;
        if (quick) this.fly(stone, slide([x, y], store, wait), store);
        else {
          const own = ownerOf(hole) === player;
          this.fly(stone, toStore(player, own, from, [x, y], this.middleOf(store)), store, wait);
        }
      }
    }
  }

  // The stones of both stores rise, fall back one after another, and are counted.
  countUp() {
    const counted = [0, 0];
    this.counter.open();
    if (this.expert()) { this.complete(); return; }
    this.counter.show(counted);
    STORES.forEach((store, player) => {
      this.stones[store].splice(0).forEach((stone, i) => {
        const place = [stone.x, stone.y], above = [stone.x, stone.y - 50];
        const way = [...hop(place, above), pause(above, (i + 1) * 250), ...hop(above, place)];
        this.fly(stone, way, store, 0, () => {
          counted[player]++;
          this.play(CLICK);
          this.counter.show(counted);
        });
      });
    });
  }

  lightPlayable() { this.light(this.playable(), SPARKLES.length * SPARKLE.ms); }

  lightFirst({ first = [] }) { this.light(first, SPARKLES.length * SPARKLE.ms); }

  lightSecond({ second = [] }) { this.light(second, SPARKLES.length * SPARKLE.ms); }

  lightStore({ move: { player } }) { this.light([STORES[player]], LIGHT); }

  pointToPlay() { this.pointTo('play', LIGHT); this.light([], LIGHT); }

  pointToRules() { this.pointTo('rules', LIGHT); this.light([], LIGHT); }

  // --- stones and lights

  // Finds a place in a hole or a store for a stone.
  putDown(stone, place) {
    const where = this.scene.places[place];
    return Object.assign(stone, isStore(place) ? placeInStore(where)
      : placeInHole(where, this.kind.grid, this.stones[place]));
  }

  // Lets a stone fly to where it has been put down. Until then, it lies where the way starts. landed() is called
  // when it arrives.
  fly(stone, way, place, wait = 0, landed = () => this.dropped(place)) {
    const flight = { stone, way, start: this.clock.now + wait, landed };
    stone.flying = true;
    this.stones[place].push(stone);
    flight.off = this.clock.after(wait + lengthOf(way), () => this.land(flight));
    this.flights.add(flight);
  }

  land(flight) {
    this.flights.delete(flight);
    flight.stone.flying = false;
    flight.landed();
    if (!this.flights.size) this.complete();
  }

  // The more stones lie in a hole, the duller it sounds.
  dropped(place) {
    const count = this.lying(place).length;
    this.play(DROP[Math.min(DROP.length - 1, Math.ceil(Math.log2(count)))]);
    if (isStore(place)) this.updateCounter();
  }

  lying(place) { return this.stones[place].filter(({ flying }) => !flying); }

  updateCounter() { this.counter.show(STORES.map((store) => this.lying(store).length)); }

  // Lights up holes or a store for a while.
  light(places, ms) {
    this.lights = places.map((place) => ({ place, since: this.clock.now }));
    const off = this.clock.after(ms, () => this.complete());
    this.task.end = () => { off(); this.lights = []; };
  }

  play(sound) { if (!this.silent) this.sound.play(sound); }

  // --- what it looks like, and where it is

  // The part that lies behind the figures: stones at rest, and under them the store that lights up.
  back() {
    const stores = this.lights.filter(({ place }) => isStore(place)).map(({ place }) => this.scene.light[place]);
    const draw = ({ look }, [x, y]) => ({ picture: this.kind.picture + look * 2, x, y });
    return [
      ...stores.map(([picture, x, y]) => ({ picture, x, y })),
      ...this.stones.flatMap((_, place) => this.lying(place)
        .map((stone) => draw(stone, [stone.x, stone.y - (place === this.pressed ? RISE : 0)]))),
      // Those that are still to take off. The last ones are at the bottom.
      ...[...this.flights].filter(({ start }) => this.clock.now < start).reverse()
        .map(({ stone, way }) => draw(stone, placeOn(way, 0))),
    ];
  }

  // The part in front of them: flying stones, which have no shadow, holes that light up, and the displays.
  front() {
    const { now } = this.clock;
    return [
      ...[...this.flights].filter(({ start }) => now >= start).map(({ stone: { look }, way, start }) => {
        const [x, y] = placeOn(way, now - start);
        return { picture: this.kind.picture + look * 2 - 1, x: Math.round(x), y: Math.round(y) };
      }),
      ...this.lights.filter(({ place }) => !isStore(place)).map(({ place, since }) => {
        const [x, y] = this.middleOf(place), i = Math.floor((now - since) / SPARKLE.ms);
        return {
          picture: SPARKLES[Math.min(i, SPARKLES.length - 1)], x: x - SPARKLE.width / 2, y: y - SPARKLE.height / 2,
        };
      }),
      ...this.counter.parts(),
    ];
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

// From a point to a line between two others.
function distance(x, y, x1, y1, x2, y2) {
  const [wide, high] = [x2 - x1, y2 - y1], part = ((x - x1) * wide + (y - y1) * high) / (wide * wide + high * high);
  const nearest = Math.max(0, Math.min(1, part));
  return Math.hypot(x - x1 - nearest * wide, y - y1 - nearest * high);
}
