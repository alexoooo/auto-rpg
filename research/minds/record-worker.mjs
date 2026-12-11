/**
 * **A bout for the fight record** (`record.mjs`), on a worker of the measuring command
 * (`measure.mjs`): each job is a bout of the tournament's protocol, its two entrants by side, and
 * its answer the bout's row. Two load hooks read the Mind's decisions and change none: the tree
 * search's root and the Options it weighed (`move-prior-hook.mjs`), and the Option the selection
 * took and the set that ran on (`option-fork-hook.mjs`, given no Option to force).
 *
 * A job with `bank` (`{ every, folder, name }`, its saves named by `name`) also keeps states for the forked record's bank
 * (`bank.mjs`): of each side's decisions made afresh with an Option to take, every `every`th
 * (from a place set by the bout's), the bout as it stood before the step it was made in
 * (`Duel.save`), written to `folder`, and answered beside the row: its side, its time, the step
 * the save is at, the poses' digest there, what was on offer and what the Mind took. The bout
 * saves itself before every step to have it, which changes nothing it does but costs: a bout of
 * the Warrior's mirror took 660 worker-seconds so, against 145 without.
 *
 * A job with `explore` (a share, more than 0) also explores: at that share of each side's decisions
 * made afresh with more than one Option to take, drawn from a stream begun at the bout's place,
 * one kind of those on offer is drawn alike among them and its best is taken in place of the
 * Mind's pick (the fork hook's `force`), and, one with an end of its own (not `open`), taken again
 * at each decision after while it runs, until it ends of itself or is off offer: so the record
 * holds what Options the Mind would seldom take, or would let go, bring when run through, where
 * they would be taken. A root so decided
 * keeps what ran (`ran`) and what the Mind chose (`chose`); its row says the share.
 */
import { register } from "node:module";
import { parentPort } from "node:worker_threads";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serialize } from "node:v8";
import { gzipSync } from "node:zlib";

register("./move-prior-hook.mjs", import.meta.url);
register("../option-fork-hook.mjs", import.meta.url);
await import("../../tests/harness/preload-data.mjs");
const { Logger } = await import("@babylonjs/core/Misc/logger.js");
const { EVALUATIONS, playCase } = await import("../../src/app/node/evaluation.ts");
const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");
const { isRefused } = await import("../../src/core/refusal.ts");
const { measuredBody } = await import("./bodies.mjs");
const { rootReading, sideOf } = await import("./root-reading.mjs");
const { struckNumbers } = await import("../../src/skills/framework/profile/numbers.ts");
const { SIDES } = await import("../../src/game/arena/duel.ts");
const { playedBy } = await import("../skills/profile-origin.mjs");
const { poseDigest } = await import("../rollouts.mjs");
const { randomStream } = await import("../../src/core/math/random.ts");

/** The likeliest of an Option's ends (`Outcome`), the first of the likeliest; none with none. */
const likeliest = (outcomes) => outcomes.reduce((best, one) => !best || one.chance > best.chance ? one : best, null);

// A worker's row is its message: Babylon's banner for each bout's scene is not.
Logger.LogLevels = Logger.NoneLogLevel;

/** Play bout `index` of the tournament's `protocol`, `entrants` (subjects) left and right, and give its row (`record.mjs`) without its key's play; with `bank`, and its states kept (`banked`); exploring at `explore`'s share of decisions where it is more than 0. */
async function playBout({ protocol, index, entrants, bank = null, explore = 0 }) {
  const cases = EVALUATIONS.tournament.protocols[protocol], condition = cases?.conditions[index];
  if (!condition) throw new Error(`the tournament has no bout ${index} on ${protocol}`);
  const world = cases.world(entrants.map((one) => one.value), condition, cases.engine ?? DEFAULT_ENGINE, entrants.map((one) => ({ character: one.character ?? {}, variations: one.variations })));
  if (isRefused(world)) throw new Error(world.refused);
  let duel = null;
  const roots = [], lives = [], deciding = { left: [], right: [] }, options = new Map();
  const optionOf = (name) => options.get(name) ?? options.set(name, options.size).get(name);
  globalThis.__searchLines = (root, at, edges) => {
    if (!duel) return;
    const reading = rootReading(root, at);
    if (!reading) return;
    const side = sideOf(root), row = { side, t: duel.clock, reading, lines: edges.map(({ pair, step, runs, worth }) => {
      const where = likeliest(step.terms.outcomes)?.leaves.where ?? null;
      return [optionOf(pair.option.name(pair.target)), Math.max(0, pair.target ?? 0), pair.option.kind, pair.option.open === true ? 1 : 0, step.terms.duration, step.terms.dealt, step.terms.taken, at.price(step, root), runs, worth,
        where?.x ?? null, where?.z ?? null, step.terms.own?.dealt ?? step.terms.dealt, step.terms.own?.taken ?? step.terms.taken];
    }), ran: null };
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
  // The bank's: the save before this step, its step and poses, each side's decisions with an Option to take, and those kept.
  let save = null, from = 0, at = null;
  const made = { left: 0, right: 0 }, banked = [];
  // Exploring, a kind drawn alike among those on offer, its best taken in place of the Mind's pick; and each side's
  // Option so drawn (`exploring`, with whether a set has begun it) taken again while it runs, null where it is not.
  const draws = explore > 0 ? randomStream(index + 1) : null, exploring = { left: null, right: null };
  const differs = (one, pick) => !pick || one[0] !== pick[0] || one[1] !== pick[1];
  const explored = (side, offered, pick, choice, force) => {
    const kept = exploring[side] && offered.find(([i, target]) => i === exploring[side].index && target === exploring[side].target);
    if (kept) return differs(kept, pick) && force(kept[0], kept[1]) ? kept : null;
    exploring[side] = null;
    if (!draws || !pick || offered.length < 2 || !(draws.next() < explore)) return null;
    const kinds = [...new Set(offered.map(([i]) => choice(i).kind))], kind = kinds[Math.floor(draws.next() * kinds.length)];
    const drawn = offered.find(([i]) => choice(i).kind === kind);
    if (!drawn || !differs(drawn, pick) || !force(drawn[0], drawn[1])) return null;
    if (choice(drawn[0]).open !== true) exploring[side] = { index: drawn[0], target: drawn[1], key: `${optionOf(drawn[2])}/${drawn[1]}`, begun: false };
    return drawn;
  };
  // The selection's pick, for the roots its side searched at this decision; a root searched at an earlier one took none.
  globalThis.__optionDecision = ({ side, time, offered, worths, pick: chose, running, choice, force }) => {
    if (!duel) return;
    const drawn = explored(side, offered, chose, choice, force), pick = drawn ?? chose;
    for (const row of deciding[side]) if (row.t === duel.clock && pick) {
      row.ran = [optionOf(pick[2]), pick[1]];
      if (drawn) row.chose = [optionOf(chose[2]), chose[1]];
      begun[side].push(row);
    }
    deciding[side].length = 0;
    if (!bank || !pick || offered.length === 0 || (made[side]++ + index) % bank.every !== 0) return;
    const file = `${bank.name}-${side}-${from}.v8.gz`;
    writeFileSync(join(bank.folder, file), gzipSync(serialize(save)));
    banked.push({ side, t: duel.clock, time, from, at, offered, worths, pick, running, file });
  };
  if (bank) mkdirSync(bank.folder, { recursive: true });
  const keep = () => { save = duel.save(); from = duel.steps; at = poseDigest(SIDES.map((side) => duel.duelists[side].built)); };
  const played = await playCase(world, cases.seconds, (built) => {
    duel = built.duel; const reader = cases.read(built, condition);
    if (bank) keep();
    return { afterStep() {
      reader.afterStep();
      if (bank) keep();
      const now = [duel.life("left"), duel.life("right")], last = lives[lives.length - 1];
      if (!last || now.some((life, k) => life !== last[k + 1])) lives.push([duel.clock, ...now]);
    }, get ended() { return reader.ended; }, reading: () => reader.reading() };
  }, {});
  if (isRefused(played)) throw new Error(played.refused);
  for (const side of SIDES) for (const row of [...begun[side], ...[...runs[side].values()].flat()]) row.until = duel.clock;
  const sides = Object.fromEntries(SIDES.map((side, k) => {
    const { body, mind } = duel.duelists[side], spec = body.built.spec;
    return [side, { entrant: entrants[k].id, body: measuredBody(spec), numbers: struckNumbers(spec), played: playedBy(spec, mind) }];
  }));
  return { protocol, index, condition, ...(explore > 0 ? { explore } : {}), sides, end: duel.clock, lives, options: [...options.keys()], roots, ...(bank ? { banked } : {}) };
}

parentPort.on("message", async (job) => {
  try { parentPort.postMessage({ result: await playBout(job) }); }
  catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
