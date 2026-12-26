/**
 * **The record's rows as the fits read them** (`fits.mjs`): of one matchup, what each fit reads of
 * each of its rows and of its bank's forks (`matchupRows`, in a worker of its own,
 * `rows-worker.mjs`), each fit's reading of a row here beside the others'. What the rows kept
 * (`rows-cache.mjs`) are keyed by is this module and what it loads (`codeOf`), so a change to how
 * a fit is fitted, a report or the hub leaves them kept, and a change to what a row is read as,
 * here or in the game's features, reads them again.
 */
import { join } from "node:path";
import { LINE, playOf, readingOf, RECORD, rowsIn } from "./record.mjs";
import { columnsOf } from "./columns.mjs";
import { runsOf } from "./runs.mjs";
import { sideBody } from "./bodies.mjs";
import { BODY_FEATURES, byFacing, FEATURES, featuresOf } from "../../src/minds/option/predictions/value/state-value.ts";
import { walkFeatures } from "../../src/minds/option/predictions/walk-arrival-time.ts";
import { drainOf, GAME_ENDS } from "../../src/game/arena/end-rule.ts";
import { PRIOR_BODY_FEATURES, PRIOR_FEATURES, PRIOR_LINES, priorFeatures } from "../../src/minds/option/predictions/search-order-prior.ts";
import { beforeOf, frameOf, STRIKE_OUTCOMES, strikeStance, strikeState } from "../../src/minds/option/predictions/strike-outcome.ts";
import { startVelocity, trialExit } from "../../src/skills/framework/profile/numbers.ts";

/** Where a recorded root's line holds each thing (`LINE`, `record.mjs`). */
const AT = Object.freeze(Object.fromEntries(LINE.map((name, k) => [name, k])));

/** What the tournament's bouts drained of each side's life by a clock: they are played under the game's end rules. */
export const drained = drainOf(GAME_ENDS);

/**
 * **The state feature set the fits read** (`stateSetOf`), as `AUTO_RPG_STATE_SET` names it: the
 * man's (`FEATURES`, "man", and where unnamed), or a body's of any build (`BODY_FEATURES`, "body").
 * Named either way, only the rows recorded with a body's readings (`shapedRow`) are read, so the two
 * are read held out on the same rows. Read where asked: a worker is made with the env its maker has.
 */
const named = () => process.env.AUTO_RPG_STATE_SET;
const manOrBody = () => named() === "body" ? BODY_FEATURES : FEATURES;
export const stateSet = () => readsFacing() ? byFacing(manOrBody()) : manOrBody();

/**
 * **Whether the state's and the strikes' fits read `facing` in the place of `around`** (`byFacing`), as `AUTO_RPG_BEARING` names the
 * one they read; `around` where unnamed. Named either way, only the rows that hold both are read.
 */
export const readsFacing = () => process.env.AUTO_RPG_BEARING === "facing";

/** Whether `row` is read by the fits: any row, or with a state set or a bearing named only one recorded with a body's readings (`Reading.foeShape`), or with both bearings. */
const shapedRow = (row) => (named() === undefined || row.roots.some((root) => root.reading?.foeShape !== undefined))
  && (process.env.AUTO_RPG_BEARING === undefined || row.roots.some((root) => root.reading?.facing !== undefined));

/**
 * **The features the prior is fitted on** (`priorFeatures`): each Option's beside the others' on
 * offer (`PRIOR_LINES`) where `AUTO_RPG_PRIOR_SET` is "lines", else the state's beside each
 * Option's (`PRIOR_FEATURES` or `PRIOR_BODY_FEATURES` by `stateSet`); the asset names them and the
 * game reads any.
 */
export const priorSet = () => process.env.AUTO_RPG_PRIOR_SET === "lines" ? PRIOR_LINES
  : manOrBody() === BODY_FEATURES ? PRIOR_BODY_FEATURES : PRIOR_FEATURES;

/** What `statesOf` reads of each row, each item of it marked with whether its bout is held out, its weight and its matchup's folder. */
export const ITEMS = Object.freeze(["states", "walks", "priors", "strikes", "pressure", "exposures"]);

/** The forks of a matchup's bank each fit reads (`matchupRows`): its walks'. */
export const FORKED = Object.freeze(["forkedWalks"]);

/**
 * **What the fits read of one matchup** (`statesOf`, each matchup in a worker of its own,
 * `rows-worker.mjs`): of each of its rows (recorded by `before`, where given; of each file, past
 * the lines `skip` gives it, `keptRows`), what each fit `asked` reads, and how many lines of each file
 * it read (`counts`); and, where `forks`, the forks of its bank each reads (`forkedOf`, `FORKED`).
 */
export async function matchupRows(matchup, asked, before, { skip = {}, forks = true } = {}) {
  const rows = [], counts = {};
  for await (const row of rowsIn(join(RECORD, matchup.name), { skip, counts })) {
    if (matchup.newest && playOf(row) !== matchup.play || !shapedRow(row) || before !== undefined && !(row.date <= before)) continue;
    const states = asked.includes("state-value") ? row.roots.map((root) => ({ x: featuresOf(readingOf(root), stateSet()), after: HORIZONS.map((h) => followed(row.lives, row.end, root.side, root.t, h, drained)) })) : [];
    const items = { states,
      walks: asked.includes("walk-arrival-time") ? walksOf(row, walkFeatures) : [], priors: asked.includes("search-order-prior") ? [priorRootsOf(row, (reading, lines) => priorFeatures(reading, lines, priorSet()), readingOf)].filter(Boolean) : [],
      strikes: Object.values(STRIKE_OUTCOMES).some((key) => asked.includes(key)) ? strikesOf(row, readingOf, drained) : [],
      pressure: asked.includes("foe-pressure") ? rowMomentsOf(row, sideBody, followed, drained) : [],
      exposures: asked.includes("foe-pressure") ? exposuresOf(row, followed, drained) : [] };
    // Each kind's items as columns (`columnsOf`), not as objects: a fifth to a seventh of the memory.
    rows.push({ matchup: matchup.name, key: row.key, date: row.date, play: playOf(row), bout: `${row.protocol}/${row.index}`, sides: row.sides, commit: row.commit, changed: row.changed, roots: row.roots.length,
      ...Object.fromEntries(ITEMS.map((kind) => [kind, columnsOf(items[kind])])) });
  }
  const forked = (fit, read) => columnsOf(forks && asked.includes(fit) ? forkedOf([matchup], read).rows : []);
  return { rows, counts, forkedWalks: forked("walk-arrival-time", (line) => forkedWalksOf(line, walkFeatures)) };
}

/**
 * **What `read` finds in the newest bank's forks of each of `matchups`** (`forkedWalksOf`), of
 * the bank's own Options on every game it was forked on (`runsOf`, `fork-bank.mjs`'s settings),
 * under its nudges and under none (a bout's first decision as it stood, `--before`), each held out
 * as its bout is (`HELD`) and marked with its matchup; none of a matchup with no bank or no forks. Of
 * one read at its newest play alone (`newest`), only the bank made on that play's game, forked on it.
 */
function forkedOf(matchups, read) {
  const found = matchups.filter((matchup) => !matchup.newest || matchup.game).flatMap((matchup) => {
    let byNudge;
    const of = matchup.newest ? { bank: matchup.game, game: matchup.game } : { game: "every" };
    try { byNudge = [.5, 0].map((nudge) => runsOf(matchup.ids, of, { cap: 6, until: 3, nudge })); } catch { return []; }
    const rows = byNudge.flatMap((states) => [...states.values()].flatMap((line) => read(line).map((one) => ({ ...one, held: HELD(line.key.split("/").slice(0, 2).join("/")), weight: 1, matchup: matchup.name }))));
    return [{ rows, bank: byNudge[0].bank, game: byNudge[0].game }];
  });
  return { rows: found.flatMap((one) => one.rows), bank: found.map((one) => one.bank).join(" and "), game: [...new Set(found.map((one) => one.game))].join(" and ") };
}

/** The bouts held out of a fit: one condition in five, by a hash of its protocol and place, both side orders together. */
export function HELD(bout) { let h = 0; for (const c of bout) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 5 === 0; }

// The state value's (`value-fit.mjs`).

/** The seconds after a state what followed is read over. */
export const HORIZONS = Object.freeze([3, 8, 20]);

/**
 * What `side` dealt and took by blows over `h` s from `t` (to the bout's `end`), by its lives at
 * each change (`lives`: [clock, left's, right's], each its bar less what the end rules drained):
 * each life's fall, less what `drained` (`drainOf`, the share of every side's full life the bout's
 * end rules drained by a clock) says was drained of both meanwhile, since the drain falls on both
 * alike and no choice brings it. None less than none.
 */
export function followed(lives, end, side, t, h, drained) {
  const at = (when) => { let lo = 0, hi = lives.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lives[m][0] <= when + 1e-9) lo = m; else hi = m - 1; } return lives[lo]; };
  const until = Math.min(t + h, end), [, l0, r0] = at(t), [, l1, r1] = at(until), both = drained(until) - drained(t);
  const [own, foe] = side === "left" ? [l0 - l1, r0 - r1] : [r0 - r1, l0 - l1];
  return { dealt: Math.max(0, foe - both), taken: Math.max(0, own - both) };
}

// The walk times' (`walk-fit.mjs`).

/** A walk Option's name read: its gait (its label, in lower case), where it goes to a strike's window; null for another Option. */
const walkOf = (name) => { const m = /^(.*?) to .*?'s window/.exec(name ?? ""); return m ? { gait: m[1] } : null; };

/**
 * **The walks' states of a record's `row`**, each `{ gait, x, seconds, speed, arrived }`
 * (`WALK_FEATURES`' `x`), by `features(where, velocity, foe, spot)` (`walkFeatures`): each root that
 * took a walk to a strike's window with both bodies standing and no strike on offer, to the side's
 * next root with one, of any kind and whatever it ran between. When it is thrown is its Mind's to
 * choose; and a Mind goes on from one window to another, so the walks to one window alone that came
 * to its strike are the quick ones. One that a body down or the bout's end cut off keeps the seconds
 * until then, not `arrived` (`waited`).
 */
export function walksOf(row, features) {
  const states = [];
  for (const side of ["left", "right"]) {
    const open = [];
    const close = (t, [vx, vz], arrived) => {
      for (const s of open.splice(0)) states.push({ gait: s.gait, x: s.x, seconds: t - s.t, speed: Math.max(0, vx * s.ux + vz * s.uz), arrived });
    };
    let last = null;
    for (const root of row.roots) {
      if (root.side !== side) continue;
      last = root;
      const reading = root.reading, line = root.ran && root.lines.find((l) => l[0] === root.ran[0] && l[1] === root.ran[1]);
      if (reading.posture !== "standing" || reading.foePosture !== "standing") { close(root.t, reading.velocity, false); continue; }
      if (root.lines.some((l) => l[2] === "strike")) { close(root.t, reading.velocity, true); continue; }
      const going = root.ran && walkOf(row.options[root.ran[0]]);
      if (!going || line?.[10] == null) continue;
      const [x, z] = reading.at, [vx, vz] = reading.velocity, [fx, fz] = reading.foeVelocity;
      open.push({ t: root.t, gait: going.gait, ...features({ x, z }, { x: vx, z: vz }, { x: fx, z: fz }, { x: line[10], z: line[11] }) });
    }
    if (last) close(row.end, last.reading.velocity, false);
  }
  return states;
}

/**
 * **The walks of a bank state's forks** (`runsOf`'s state of `fork-bank.mjs`'s rows), each
 * `{ gait, x, seconds, speed }` as `walksOf` gives a record's, by `features` (`walkFeatures`): each
 * fork that took a walk to a strike's window standing and arrived (its Option over, no site left to
 * walk to: the window reached with the limb ready), read from where it was forked: the way from
 * there to the spot its model left it at (its likeliest end's place, as a record's line keeps it),
 * the body's and the foe's velocities there; its seconds, and its speed along that way as it
 * arrived. The foe's posture is not read at a fork's start.
 */
export function forkedWalksOf(line, features) {
  return line.forks.flatMap((fork) => {
    const going = walkOf(fork.name), run = fork.run, spot = fork.predicted?.outcomes.reduce((a, b) => b.chance > a.chance ? b : a);
    if (!going || !fork.chose?.taken || !run?.to || spot?.x == null || run.from?.posture !== "standing" || run.why?.entry !== "no site to walk to") return [];
    const { x, z, vx, vz, foe } = run.from, read = features({ x, z }, { x: vx, z: vz }, { x: foe.vx, z: foe.vz }, { x: spot.x, z: spot.z });
    return [{ gait: going.gait, x: read.x, seconds: run.seconds, speed: Math.max(0, run.to.vx * read.ux + run.to.vz * read.uz) }];
  });
}

// The search-order prior's (`prior-fit.mjs`).

/**
 * **A row's roots as the prior is fitted to them**: each root that weighed two Options or more, its
 * lines' features one run (`x`, `features` the game's `priorFeatures`, `readingOf` the record's), how
 * many it weighed (`sizes`), and each line's share of each target (`targets`, by `PRIOR_TARGETS`'
 * name): the line the selection took, the Mind's own pick where an exploring play drew another
 * (`chose`); a root whose target says nothing (the selection took none of its lines) has it NaN
 * throughout.
 */
export function priorRootsOf(row, features, readingOf) {
  const x = [], sizes = [], took = [];
  for (const root of row.roots) {
    if (root.lines.length < 2) continue;
    const lines = root.lines.map((line) => ({ open: line[AT.open] === 1, seconds: line[AT.seconds], dealt: line[AT.dealt], taken: line[AT.taken], price: line[AT.price],
      where: line[AT.x] == null || line[AT.z] == null ? null : { x: line[AT.x], z: line[AT.z] } }));
    for (const one of features(readingOf(root), lines)) x.push(...one);
    sizes.push(lines.length);
    const picked = (root.chose ?? root.ran) ? root.lines.findIndex((line) => line[AT.option] === (root.chose ?? root.ran)[0] && line[AT.target] === (root.chose ?? root.ran)[1]) : -1;
    for (let k = 0; k < lines.length; k++) took.push(picked < 0 ? NaN : k === picked ? 1 : 0);
  }
  return { x: Float32Array.from(x), sizes: Int32Array.from(sizes), targets: { took: Float32Array.from(took) } };
}

// What strikes brought (`strike-fit.mjs`).

/** How soon after a strike ended another counts as begun straight after it, s. */
const STRAIGHT_AFTER = 0.15;

/** A strike's phases in the order it goes through them (`Phase`, `src/skills/framework/action.ts`). */
const PHASES = Object.freeze(["prepare", "commit", "release"]);

/** The fitted strike an action's name is of (`STRIKE_OUTCOMES`: a body holding one variation of a skill says the skill alone), or none. */
const fittedAs = (action) => Object.keys(STRIKE_OUTCOMES).find((one) => one === action || one.startsWith(`${action}/`));

/**
 * **The strikes of a record's `row` carried through**, each from the last root before it was live:
 * `{ skill, by, x, before, seconds, dealt, taken, down, exit, left }`: the fighter that threw it, its
 * features (`STRIKE_FEATURES`, by `readsFacing`), what the side did just before (`beforeOf`), how long it ran (a hand's
 * to its release, where the next strike takes the limb; a foot's until it is down and the body free,
 * since nothing else can strike before), the life dealt and taken meanwhile, whether it
 * ended with the body down, where it left the two (`trialExit`), and at what velocity it left the
 * body, along the way to the foe and across it to the striking side. They are read from what each
 * root's body was doing (`strikerState`'s `live`), not from the Option it took: an Option goes on
 * past its strike to the next of the same limb, and one begun beside a walk may have no root name it. One that neither committed nor
 * ended with the body down is not read, its own Mind having chosen again, nor one the bout's end
 * cut: what they brought says nothing of the strike. One stopped, stalled or missed since is.
 */
export function strikesOf(row, readingOf, drained) {
  const strikes = [];
  for (const side of ["left", "right"]) {
    const mine = row.roots.filter((root) => root.side === side && root.reading.striker);
    const liveAt = (root, limb) => root.reading.striker.live.find(([one]) => one === limb), rankOf = (one) => PHASES.indexOf(one[2]);
    /** Whether `limb`'s strike at `mine[i]` is another than the one at the root before, or that root's had none. */
    const begun = (i, limb) => {
      const now = liveAt(mine[i], limb), then = liveAt(mine[i - 1], limb);
      return !!now && (!then || then[1] !== now[1] || rankOf(now) < rankOf(then));
    };
    for (let i = 1; i < mine.length; i++) for (const [limb, action] of mine[i].reading.striker.live) {
      const root = mine[i - 1], skill = fittedAs(action), foot = limb.startsWith("foot.");
      if (!skill || root.reading.down || !begun(i, limb)) continue;
      let over = i;
      while (over < mine.length && (over === i || !begun(over, limb)) && liveAt(mine[over], limb) && (foot || liveAt(mine[over], limb)[2] !== "release")) over++;
      if (over === mine.length) continue;
      const next = mine[over], last = next.reading.striker.last, seconds = next.t - root.t;
      const committed = !!liveAt(next, limb) || mine.slice(i, over).some((one) => rankOf(liveAt(one, limb)) > 0) || last?.[1] === limb && next.t - last[0] >= root.t - 1e-6;
      if (!committed && !next.reading.down) continue;
      const reading = readingOf(root), { into } = frameOf(reading), hand = limb.endsWith(".left") ? -1 : 1, [along, across] = into(...next.reading.velocity);
      const stance = root.reading.striker, prior = stance.last && stance.last[0] <= STRAIGHT_AFTER ? stance.last[1] : null;
      strikes.push({ skill, by: row.sides[side].entrant, x: [...strikeState(reading, limb, readsFacing()), ...strikeStance(stance, limb)], before: beforeOf(prior, limb), seconds,
        ...followed(row.lives, row.end, side, root.t, seconds, drained), down: next.reading.down, exit: trialExit(next.reading, reading.apart), left: [along, hand * across] });
    }
  }
  return strikes;
}

// The measured pressure's (`pressure-fit.mjs`).

/** The seconds after a moment the life a struck body lost is read by, rising; the asset keeps them for the game to read. */
export const PRESSURE_HORIZONS = Object.freeze([.2, .5, .9, 1.65, 3, 6, 10, 20]);
/** How long a fall unsettles a fight, s: a moment this soon after either side's is none. */
export const UNSETTLED = 3;

/**
 * **The moments of a fight-record row** (`record.mjs`; a hub's rated bout, `hub/play.mjs`): each
 * root a moment of its side, the foe's phase as the side read it (`reading.phase`), `range` the two
 * apart centre to centre (`reading.apart`), `velocity` the side's against the foe's, toward it and
 * across (`startVelocity`), the two bodies as the row measured them (`sideBody`), and the life the
 * side lost by each horizon after, less what the end rules drained (`followed`, `drained`). A moment past whose last
 * horizon the bout ended otherwise than by a life spent is none, as is one within `UNSETTLED` s of
 * either side's fall: the first root after a standing one that reads its body down.
 */
export function rowMomentsOf(row, sideBody, followed, drained) {
  const ended = row.lives.some(([, left, right]) => left <= 0 || right <= 0), falls = [];
  const was = { left: "standing", right: "standing" };
  for (const root of row.roots) {
    if (was[root.side] === "standing" && root.reading.posture !== "standing") falls.push(root.t);
    was[root.side] = root.reading.posture;
  }
  return row.roots.flatMap(({ side, t, reading }) => {
    if (!ended && t + PRESSURE_HORIZONS.at(-1) > row.end || falls.some((at) => t >= at && t - at < UNSETTLED) || !reading.phase) return [];
    const struck = sideBody(row.sides[side]), striker = sideBody(row.sides[side === "left" ? "right" : "left"]);
    const velocity = startVelocity({ x: reading.foeAt[0] - reading.at[0], z: reading.foeAt[1] - reading.at[1] },
      { x: reading.velocity[0] - reading.foeVelocity[0], z: reading.velocity[1] - reading.foeVelocity[1] });
    return [{ striker, struck, range: reading.apart, velocity, phase: reading.phase, lost: PRESSURE_HORIZONS.map((h) => followed(row.lives, row.end, side, t, h, drained).taken) }];
  });
}

/**
 * **What being down cost each side of a fight-record `row`**: of each root that reads its side off its feet, until
 * the side's next, its posture, the seconds and the life it lost in them (`followed`, `drained`).
 */
export function exposuresOf(row, followed, drained) {
  return ["left", "right"].flatMap((side) => {
    const roots = row.roots.filter((root) => root.side === side);
    return roots.flatMap(({ t, reading: { posture } }, i) => {
      const seconds = (roots[i + 1]?.t ?? row.end) - t;
      return posture === "standing" || !(seconds > 0) ? [] : [{ posture, seconds, lost: followed(row.lives, row.end, side, t, seconds, drained).taken }];
    });
  });
}
