// Which hints and comments the teacher may give, and how often: the game's data has a table for each level that says
// so, the same way for all games. What they are about, and what they show on the board, is in teacher.js of each game.

import { below } from './chance.js';
import { OFFER } from './interview.js';

const NEVER = 0x7FFFFFFF;              // in the place of an event: there is none

export class Hints {
  // number: of the table. checks: { before, after }, for hints before a move of the child, and for comments after it.
  // Both are { event: check(what) }. A check returns something false, or the places to show: { first, second }. told:
  // how often each hint has come since the page was opened, { event: number }. interviews: see interview.js.
  constructor(data, number, { before, after }, told, interviews = { unseen: [] }) {
    // One of the rules isn't about anything on the board: an interview may come at any time, if there is one.
    const isThere = () => interviews.unseen.length > 0 && {};
    const checks = { before: isThere() ? { ...before, [OFFER]: isThere } : before, after };
    this.rules = data.records('teb ', number, 9).map(([when, event, order, needs, unless, limits, , , instead]) => ({
      event, needs, unless,
      after: when === 0, check: checks[when === 0 ? 'after' : 'before'][event],
      importance: order >> 16, chance: order & 0xFFFF, inGame: limits >> 16, inAll: limits & 0xFFFF,
      interview: instead >> 16,        // percent: how often there is an interview instead
    })).filter(({ check }) => check).sort((a, b) => a.importance - b.importance);
    Object.assign(this, { told, interviews });
    this.offered = null;               // the interview that nobody has wanted to see yet: { film, isLastTime }
  }

  // The most important thing to say, { event, first, second }, or null. after: whether it is about the move that the
  // child has just made. what: for the checks. told: like the one above, but only for this game.
  find(after, what, told) {
    for (const rule of this.inOrder(this.rules.filter((one) => one.after === after))) {
      const shown = this.may(rule, told) && rule.check(what);
      if (shown) return (!after && this.offer(rule, told)) || { event: rule.event, ...shown };
    }
    return null;
  }

  // An interview instead of what the child could do: { event, film }, or null. There is only one in a game. If nobody
  // wants to see it, the teacher offers it once more the next time.
  offer({ interview }, told) {
    const { offered, interviews } = this;
    this.offered = null;
    if (!interviews.unseen.length) return null;
    if (offered && !offered.isLastTime && interview) this.offered = { ...offered, isLastTime: true };
    else if (!told[OFFER] && below(100) < interview) this.offered = { film: interviews.draw(), isLastTime: false };
    return this.offered && { event: OFFER, film: this.offered.film };
  }

  // Somebody has seen it.
  hasShown(film, told) {
    this.has(OFFER, told);
    this.interviews.crossOff(film);
    this.offered = null;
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
