/**
 * **A bout's decisions as the fight record keeps them** (`record.mjs`'s row), read as the bout plays
 * by the load hooks (`trace-hooks.mjs`, registered before the Mind's code loads), by the measuring
 * command's worker (`record-worker.mjs`) and by the hub's ratings play (`hub/play.mjs`). It imports
 * the Mind's code, so it is loaded after the hooks.
 *
 * With `explore` (a share, more than 0) it also explores: at that share of each side's decisions
 * made afresh with more than one Option to take, drawn from a stream begun at the bout's `index`, one
 * kind of those on offer is drawn alike among them and its best is taken in place of the Mind's pick
 * (the fork hook's `force`), and, one with an end of its own (not `open`), taken again at each
 * decision after while it runs, until it ends of itself or is off offer: so the record holds what
 * Options the Mind would seldom take, or would let go, bring when run through, where they would be
 * taken. A root so decided keeps what ran (`ran`) and what the Mind chose (`chose`).
 */
import { rootReading, sideOf } from "./root-reading.mjs";
import { LINE } from "./record.mjs";
import { measuredBody } from "./bodies.mjs";
import { playedBy } from "../skills/profile-origin.mjs";
import { struckNumbers } from "../../src/skills/framework/profile/numbers.ts";
import { SIDES } from "../../src/game/arena/duel.ts";
import { placeInWindow } from "../../src/skills/intent/action-window.ts";
import { randomStream } from "../../src/core/math/random.ts";

/** Where an Option on offer begins in a root's line (`LINE`), its `kind`. */
const OFFERED_AT = LINE.indexOf("kind");

/**
 * **The strikes `root`'s body cannot begin as its choices stand** (`SkillsActions.menu`), each `[why, ahead, across]`: `why` by
 * `whyOf` its skill, limb, region and what refuses it (`Readiness`' reason), and, where it names a window, how far past the
 * window's nearer edge its target is each way, m (0 within; less than 0 nearer than the window, or to its left).
 */
const refusedAt = (root, whyOf) => root.sight.actions.menu().filter(({ foe, readiness }) => foe === root.focus.id && readiness.kind !== "ready").map(({ skill, limb, region, readiness }) => {
  const why = whyOf(`${skill} ${limb} ${region.mark ?? region.segment}: ${readiness.reason}`), { window } = readiness;
  if (!window) return [why];
  const { x, z } = root.sight.view.legs.centre, off = placeInWindow(window, x, z, root.sight.actions.around.heading);
  return [why, ...[window.along, window.across].map(([least, most], k) => Math.sign(off[k]) * Math.max(0, Math.abs(off[k]) - (most - least) / 2))];
});

/** The likeliest of an Option's ends (`Outcome`), the first of the likeliest; none with none. */
const likeliest = (outcomes) => outcomes.reduce((best, one) => !best || one.chance > best.chance ? one : best, null);

/**
 * **What a bout's decisions are read into** (`traceDecisions`): the hooks' readers set on this
 * thread for one bout of the tournament's or the hub's, its place `index` seeding what `explore`
 * draws, and `decided`, where given, told each decision's side, time, offer, worths, the pick taken
 * (the drawn one where it explored) and what ran on. `watch(duel)` once the bout is built,
 * `afterStep()` after each of its steps, and `finished()` once it has ended: the row's `end`,
 * `lives` (both at each change, `[clock, left, right]`), `options` (each Option's name by its place),
 * `refusals` (each reason by its place) and `roots` (`record.mjs`).
 */
export function traceDecisions({ index, explore = 0, decided = null }) {
  let duel = null;
  const roots = [], lives = [], deciding = { left: [], right: [] }, options = new Map(), refusals = new Map();
  const placeOf = (names) => (name) => names.get(name) ?? names.set(name, names.size).get(name), optionOf = placeOf(options), whyOf = placeOf(refusals);
  globalThis.__searchLines = (root, at, edges) => {
    if (!duel || !root.focus) return;
    const reading = rootReading(root, at, duel.duelists[sideOf(root)].body.built.spec);
    if (!reading) return;
    const lines = edges.map(({ pair, step, runs, worth }) => {
      const where = likeliest(step.terms.outcomes)?.leaves.where ?? null;
      return [optionOf(pair.option.name(pair.target)), Math.max(0, pair.target ?? 0), pair.option.kind, pair.option.open === true ? 1 : 0, step.terms.duration, step.terms.dealt, step.terms.taken, at.price(step, root), runs, worth,
        where?.x ?? null, where?.z ?? null, step.terms.own?.dealt ?? step.terms.dealt, step.terms.own?.taken ?? step.terms.taken];
    });
    // An Option on offer that a line holds the same of (`OFFERED`) is kept as that line's place, as `readingOf` reads it.
    const offered = reading.offered.map((one) => { const k = lines.findIndex((line) => one.every((value, i) => line[OFFERED_AT + i] === value)); return k < 0 ? one : k; });
    const side = sideOf(root), row = { side, t: duel.clock, reading: { ...reading, offered }, lines, refused: refusedAt(root, whyOf), ran: null };
    roots.push(row); deciding[side].push(row);
  };
  // Until when each root's Option ran: the roots taking one at this decision (`begun`), then those whose Option runs (`runs`, by
  // its place and target), each ended at the first set it is not in or was begun again in, and at the bout's end.
  const begun = { left: [], right: [] }, runs = { left: new Map(), right: new Map() };
  globalThis.__optionSet = ({ side, running }) => {
    if (!duel) return;
    const on = new Map(running.map(([, target, name, ranOn]) => [`${optionOf(name)}/${target}`, ranOn])), open = runs[side], ours = exploring[side];
    if (ours) { if (!on.has(ours.key) || ours.begun && on.get(ours.key) !== true) exploring[side] = null; else ours.begun = true; }
    for (const [key, rows] of open) if (on.get(key) !== true) { for (const row of rows) row.until = duel.clock; open.delete(key); }
    for (const row of begun[side]) {
      const key = `${row.ran[0]}/${row.ran[1]}`;
      if (on.has(key)) (open.get(key) ?? open.set(key, []).get(key)).push(row); else row.until = duel.clock;
    }
    begun[side].length = 0;
  };
  // Exploring, a kind drawn alike among those on offer, its best taken in place of the Mind's pick; and each side's
  // Option so drawn (`exploring`, with whether a set has begun it) taken again while it runs, null where it is not.
  const draws = explore > 0 ? randomStream(index + 1) : null, exploring = { left: null, right: null };
  const differs = (one, pick) => !pick || one[0] !== pick[0] || one[1] !== pick[1];
  // Each gives the Option drawn, or null where the Mind's pick stands, and the chance the play took what it took (`p`):
  // the Mind's pick, unless a draw took another kind's best; one drawn, its kind's share of the draws; one held on, 1.
  const explored = (side, offered, pick, choice, force) => {
    const kept = exploring[side] && offered.find(([i, target]) => i === exploring[side].index && target === exploring[side].target);
    if (kept) return differs(kept, pick) && force(kept[0], kept[1]) ? { drawn: kept, p: 1 } : { drawn: null, p: 1 };
    exploring[side] = null;
    if (!draws || !pick || offered.length < 2) return { drawn: null, p: 1 };
    const kinds = [...new Set(offered.map(([i]) => choice(i).kind))], first = (kind) => offered.find(([i]) => choice(i).kind === kind);
    const best = first(choice(pick[0]).kind), stays = 1 - explore + (best && !differs(best, pick) ? explore / kinds.length : 0);
    if (!(draws.next() < explore)) return { drawn: null, p: stays };
    const drawn = first(kinds[Math.floor(draws.next() * kinds.length)]);
    if (!drawn || !differs(drawn, pick) || !force(drawn[0], drawn[1])) return { drawn: null, p: stays };
    if (choice(drawn[0]).open !== true) exploring[side] = { index: drawn[0], target: drawn[1], key: `${optionOf(drawn[2])}/${drawn[1]}`, begun: false };
    return { drawn, p: explore / kinds.length };
  };
  // The selection's pick, for the roots its side searched at this decision; a root searched at an earlier one took none.
  globalThis.__optionDecision = ({ side, time, offered, worths, pick: chose, running, choice, force }) => {
    if (!duel) return;
    const { drawn, p } = explored(side, offered, chose, choice, force), pick = drawn ?? chose;
    for (const row of deciding[side]) if (row.t === duel.clock && pick) {
      row.ran = [optionOf(pick[2]), pick[1]];
      if (drawn) row.chose = [optionOf(chose[2]), chose[1]];
      if (draws) row.p = p;
      begun[side].push(row);
    }
    deciding[side].length = 0;
    decided?.({ side, time, offered, worths, pick, running });
  };
  return {
    watch(built) { duel = built; },
    afterStep() {
      const now = [duel.life("left"), duel.life("right")], last = lives[lives.length - 1];
      if (!last || now.some((life, k) => life !== last[k + 1])) lives.push([duel.clock, ...now]);
    },
    finished() {
      for (const side of SIDES) for (const row of [...begun[side], ...[...runs[side].values()].flat()]) row.until = duel.clock;
      return { end: duel.clock, lives, options: [...options.keys()], refusals: [...refusals.keys()], roots };
    },
  };
}

/**
 * **Each side of `duel` as a row names it** (`record.mjs`'s `sides`): its entrant (`names`, the left's
 * first), its body as the state value finds it, as numbers (`MeasuredBody`), its numbers as a struck
 * body's, and the Mind that played it with a digest of every record it read (`playedBy`): its data.
 */
export const sidesOf = (duel, names) => Object.fromEntries(SIDES.map((side, k) => {
  const { body, mind } = duel.duelists[side], spec = body.built.spec;
  return [side, { entrant: names[k], body: measuredBody(spec), numbers: struckNumbers(spec), played: playedBy(spec, mind) }];
}));
