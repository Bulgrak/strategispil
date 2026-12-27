// Which hints and comments the teacher may give, and how often: the game's data has a table for each level that says
// so, the same way for all games. What they are about, and what they show on the board, is in teacher.js of each game.

import { below } from './chance.js';

const NEVER = 0x7FFFFFFF;              // in the place of an event: there is none

export class Hints {
  // number: of the table. checks: { before, after }, for hints before a move of the child, and for comments after it.
  // Both are { event: check(what) }. A check returns something false, or the places to show: { first, second }. told:
  // how often each hint has come since the page was opened, { event: number }.
  constructor(data, number, checks, told) {
    this.rules = data.records('teb ', number, 9).map(([when, event, order, needs, unless, limits]) => ({
      event, needs, unless,
      after: when === 0, check: checks[when === 0 ? 'after' : 'before'][event],
      importance: order >> 16, chance: order & 0xFFFF, inGame: limits >> 16, inAll: limits & 0xFFFF,
    })).filter(({ check }) => check).sort((a, b) => a.importance - b.importance);
    this.told = told;
  }

  // The most important thing to say, { event, first, second }, or null. after: whether it is about the move that the
  // child has just made. what: for the checks. told: like the one above, but only for this game.
  find(after, what, told) {
    for (const rule of this.inOrder(this.rules.filter((one) => one.after === after))) {
      const shown = this.may(rule, told) && rule.check(what);
      if (shown) return { event: rule.event, ...shown };
    }
    return null;
  }

  // The most important ones first. Among equals, the program begins with any of them, and goes on from there in the
  // order of the table.
  inOrder(rules) {
    const ranks = new Map();
    for (const rule of rules) ranks.set(rule.importance, [...(ranks.get(rule.importance) || []), rule]);
    return [...ranks.values()].flatMap((equals) => {
      const start = below(equals.length);
      return [...equals.slice(start), ...equals.slice(0, start)];
    });
  }

  may({ event, chance, needs, unless, inGame, inAll }, told) {
    return below(100) < chance && (needs === NEVER || told[needs] > 0) && !(told[unless] > 0)
      && (told[event] || 0) < inGame && (this.told[event] || 0) < inAll;
  }

  // Has to be called for each step of a hint or a comment that counts, see tellHint in game.js.
  has(event, told) { for (const counts of [told, this.told]) counts[event] = (counts[event] || 0) + 1; }
}
