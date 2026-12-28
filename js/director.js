// Decides who says and does what when. The game reports what happens, as events: "the child has captured stones".
// Tables in the game's data say what may follow each of them: chains of steps, such as "the stones go to the store",
// "the hyena cheers", "the boy looks angry". The rules below are those of the program from 1996.

import { byWeight } from './chance.js';

// How an event is treated while something else is going on:
export const MOVE = 1;       // must be seen, in order; it ends all talk
export const ANSWER = 2;     // to a click: comes at once, and a new answer replaces an old one
export const TALK = 3;       // is interrupted by an answer, and goes on after it

const ALWAYS = 0x7FFFFFFF;

// The steps in the tables with these numbers.
export function readSteps(data, numbers) {
  return numbers.flatMap((number) => data.records('TER ', number, 14)).map((record) => ({
    event: record[1], weight: record[2], behaviour: record[7],
    together: record[4] === 1,   // starts while the step before goes on, `delay` ms after its start
    delay: record[3],
    loud: record[6] === 1,       // only one step at a time may be loud
    group: record[9],            // of the steps with the same bit here, only one can be in a chain
    after: record[10],           // comes only right after this behaviour
    who: record[11],             // 1: only for beginners, 2: only for experts
    stage: record[12],           // the place in the chain, as a bit
    counts: record[13] === 1,    // for how often the event has come, see post()
  }));
}

// Some of the teacher's steps are signs: that she has something to say about an event. The table with this number says
// what that is. She says it when she is clicked.
export function readSigns(data, number) {
  return data.records('TCR ', number, 10).map((record) => ({
    event: record[1], weight: record[2], sign: record[5], words: record[6], counts: record[8] === 1,
  }));
}

// A step that isn't in the tables. Nothing follows it.
const single = (behaviour) => ({ event: null, behaviour, loud: true });

export class Director {
  // actors: who carries out the behaviours, by the first digits of their numbers: { 300: a figure, 1205: the board }.
  // They have perform(behaviour, details) and finish(). The board, where steps leave something behind, also has
  // settle(behaviour, details), which does the same at once. The figures, which can be clicked, have
  // mayRepeat(behaviour), answers, isAlone, goBack(atOnce) and skip(behaviour), see figure.js. expert(): whether an
  // expert plays. signs: what the teacher has to say, see readSigns.
  constructor(clock, steps, actors, expert, signs = []) {
    Object.assign(this, { clock, steps, actors, expert, signs });
    this.figures = Object.values(actors).filter(({ mayRepeat }) => mayRepeat);
    this.queue = [];          // events that wait
    this.chain = null;        // the chain that runs
    this.interrupted = null;  // a chain that goes on later
    this.words = new Map();   // what somebody says when he is clicked: actor: { first, details }
    this.hasNews = false;     // whether an event has been reported since the last tick()
  }

  // Reports an event. details: what the actors need to know, such as the move. One of them is for the director:
  // counted() is called after each step that counts, but not if one of the figures is cut short in it. first: the step
  // to begin with, instead of one that is drawn by lot.
  post(event, priority, details = {}, first = null) {
    const { queue } = this;
    // After a move or a click, nobody wants to hear any more what was still to be said before it.
    if (priority !== TALK) while (queue.length && queue[queue.length - 1].priority !== MOVE) queue.pop();
    queue.push({ event, priority, details, first });
    this.hasNews = true;
  }

  // Lets somebody do one thing.
  say(behaviour, priority, details = {}) { this.post(null, priority, details, single(behaviour)); }

  // Somebody has been clicked. All are quiet, and he says again what he has said last. What follows it in the tables
  // comes again, too. If he has said nothing yet, he says one of his phrases, and stays with that one.
  ask(actor) {
    this.hush();
    if (!this.words.has(actor)) {
      const { behaviour } = byWeight(actor.answers, ({ weight }) => weight);
      this.words.set(actor, { first: single(behaviour), details: {} });
    }
    const { first, details } = this.words.get(actor);
    this.post(first.event, ANSWER, details, first);
  }

  // After a move, nobody says again what he has said before it.
  forget() { this.words.clear(); }

  get idle() { return !this.chain && !this.interrupted && !this.queue.length; }

  // Whether something that changes the board goes on or is still to come.
  get moving() {
    const { chain, queue } = this;
    const steps = chain && chain.priority === MOVE
      ? [...chain.running.values(), ...chain.steps.slice(chain.next)] : [];
    return queue.some(({ priority }) => priority === MOVE) || steps.some((step) => this.actorOf(step).settle);
  }

  // When the next step is due, if that is only a matter of time. The others begin when something else is over.
  get next() {
    const { chain } = this, step = chain && chain.steps[chain.next];
    return step && step.together ? chain.started + step.delay : Infinity;
  }

  // Has to be called again and again. Starts what is due.
  tick() {
    this.hasNews = false;
    for (;;) {
      const { chain, queue } = this;
      if (chain && chain.next === chain.steps.length && !chain.running.size) {
        this.chain = null;
      } else if (!chain && this.interrupted) {
        this.chain = this.interrupted;
        this.interrupted = null;
      } else if (queue.some(({ priority }) => priority === ANSWER)) {
        if (chain) this.interrupt();
        while (queue[0].priority === MOVE) this.settle(this.begin(queue.shift()));
        this.chain = this.begin(queue.shift());
      } else if (queue.length && queue[0].priority === MOVE && !(chain && chain.priority === MOVE)) {
        if (chain) this.interrupt();
        this.interrupted = null;
        this.chain = this.begin(queue.shift());
      } else if (!chain && queue.length) {
        this.chain = this.begin(queue.shift());
      } else if (!chain || !this.advance(chain)) {
        return;
      }
    }
  }

  // Ends all talk. What changes the board is still carried out, at once.
  hush() {
    if (this.chain) this.interrupt();
    this.interrupted = null;
    for (const item of this.queue.splice(0)) if (item.priority === MOVE) this.settle(this.begin(item));
  }

  begin({ event, priority, details, first }) {
    const steps = this.plan(event, first);
    if (event !== null) this.prepare(steps, priority);
    return { priority, details, steps, next: 0, running: new Map(), started: 0, cued: -1 };
  }

  // Nobody does anything of their own accord any more when it goes on with an event. After a move, nobody says again
  // what they have said before it, and signs go down. But those who have something to do in this chain see to that
  // themselves.
  prepare(steps, priority) {
    for (const figure of this.figures) {
      if (figure.isAlone) figure.finish();
      if (priority !== MOVE || steps.some((step) => this.actorOf(step) === figure)) continue;
      this.words.delete(figure);
      figure.goBack(true);
    }
  }

  // Draws the steps of a chain by lot. That is done before it starts.
  plan(event, first) {
    const steps = first ? [first] : [], player = this.expert() ? 2 : 1;
    const own = this.steps.filter((step) => step.event === event);
    let { stage, group: used } = first || { stage: 0, group: 0 };
    for (;;) {
      const next = stage ? stage * 2 : 1, there = own.filter((step) => step.stage & next);
      if (!there.length) return steps;
      const meant = there.filter(({ who }) => who === 0 || who === player);
      if (!meant.length) { stage = next; continue; }
      const last = steps[steps.length - 1];
      const free = meant.filter((step) => step.weight > 0 && !(step.group & used)
        && (step.after === ALWAYS || (last && last.behaviour === step.after)));
      if (!free.length) return steps;
      const step = byWeight(free, ({ weight }) => weight);
      steps.push(step);
      stage = step.stage;
      used |= step.group;
    }
  }

  // Starts the next step of the chain if it is time. Returns whether it did.
  advance(chain) {
    const step = chain.steps[chain.next];
    if (!step || !this.isDue(chain, step)) return false;
    const actor = this.actorOf(step);
    chain.next++;
    chain.started = this.clock.now;
    chain.running.set(actor, step);
    if (actor.mayRepeat) this.remember(actor, step, chain);
    actor.perform(step.behaviour, {
      ...chain.details,
      // At a cue (somebody says the word that the next step belongs to), the next step comes at once.
      cue: () => { chain.cued = chain.next; },
      done: () => {
        // If it has been cut short, it isn't there any more. What the board does counts all the same.
        const isDone = chain.running.delete(actor) || actor.settle;
        if (isDone && step.counts && chain.details.counted) chain.details.counted();
      },
    });
    return true;
  }

  // Keeps what somebody says, for a click on him. After a sign, that is what the sign was for. Otherwise, gestures
  // don't count. The chain goes on from there as it has the first time.
  remember(actor, step, { steps, details }) {
    const meant = this.signs.filter(({ event, sign }) => event === step.event && sign === step.behaviour);
    if (!meant.length && !actor.mayRepeat(step.behaviour)) return;
    const { words, counts } = meant.length ? byWeight(meant, ({ weight }) => weight) : step;
    const group = steps.slice(0, steps.indexOf(step) + 1).reduce((used, one) => used | one.group, 0);
    this.words.set(actor, { first: { ...step, behaviour: words || step.behaviour, counts, group }, details });
  }

  isDue(chain, step) {
    const running = [...chain.running.values()];
    if (chain.running.has(this.actorOf(step))) return false;
    if (chain.next === 0 || chain.next === chain.cued) return true;
    if (step.together ? this.clock.now < chain.started + step.delay : running.length) return false;
    return running.length < 2 && !(step.loud && running.some((other) => other.loud));
  }

  interrupt() {
    const { chain } = this;
    this.chain = null;
    if (chain.priority === MOVE) this.settle(chain); else this.cutShort(chain);
    if (chain.priority === TALK) this.interrupted = chain;
  }

  cutShort({ running }) {
    const actors = [...running.keys()];
    running.clear();
    for (const actor of actors) actor.finish();
  }

  // Carries out the rest of a chain at once. Only what changes the board matters then, and whose turn it is.
  settle(chain) {
    this.cutShort(chain);
    for (const step of chain.steps.slice(chain.next)) {
      const actor = this.actorOf(step);
      if (actor.settle) actor.settle(step.behaviour, chain.details); else actor.skip(step.behaviour);
    }
  }

  actorOf({ behaviour }) { return this.actors[Math.floor(behaviour / 1000)]; }
}
