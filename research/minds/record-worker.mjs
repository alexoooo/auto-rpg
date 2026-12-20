/**
 * **A bout for the fight record** (`record.mjs`), on a worker of the measuring command
 * (`measure.mjs`): each job is a bout of the tournament's protocol, its two entrants by side, and
 * its answer the bout's row, its decisions read as it plays (`trace.mjs`, by the load hooks of
 * `trace-hooks.mjs`, which change none of them).
 *
 * A job with `bank` (`{ every, folder, name }`, its saves named by `name`) also keeps states for the forked record's bank
 * (`bank.mjs`): of each side's decisions made afresh with an Option to take, every `every`th
 * (from a place set by the bout's), the bout as it stood before the step it was made in
 * (`Duel.save`), written to `folder`, and answered beside the row: its side, its time, the step
 * the save is at, the poses' digest there, what was on offer and what the Mind took. The bout
 * saves itself before every step to have it, which changes nothing it does but costs: a bout of
 * the Warrior's mirror took 660 worker-seconds so, against 145 without.
 *
 * A job with `explore` (a share, more than 0) also explores at that share of decisions
 * (`traceDecisions`); its row says the share.
 */
import "./trace-hooks.mjs";
import { parentPort } from "node:worker_threads";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serialize } from "node:v8";
import { gzipSync } from "node:zlib";

await import("../../tests/harness/preload-data.mjs");
const { Logger } = await import("@babylonjs/core/Misc/logger.js");
const { EVALUATIONS, playCase } = await import("../../src/app/node/evaluation.ts");
const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");
const { isRefused } = await import("../../src/core/refusal.ts");
const { SIDES } = await import("../../src/game/arena/duel.ts");
const { poseDigest } = await import("../rollouts.mjs");
const { sidesOf, traceDecisions } = await import("./trace.mjs");

// A worker's row is its message: Babylon's banner for each bout's scene is not.
Logger.LogLevels = Logger.NoneLogLevel;

/** Play bout `index` of the tournament's `protocol`, `entrants` (subjects) left and right, and give its row (`record.mjs`) without its key's play; with `bank`, and its states kept (`banked`); exploring at `explore`'s share of decisions where it is more than 0. */
async function playBout({ protocol, index, entrants, bank = null, explore = 0 }) {
  const cases = EVALUATIONS.tournament.protocols[protocol], condition = cases?.conditions[index];
  if (!condition) throw new Error(`the tournament has no bout ${index} on ${protocol}`);
  const world = cases.world(entrants.map((one) => one.value), condition, cases.engine ?? DEFAULT_ENGINE, entrants.map((one) => ({ character: one.character ?? {}, variations: one.variations })));
  if (isRefused(world)) throw new Error(world.refused);
  let duel = null;
  // The bank's: the save before this step, its step and poses, each side's decisions with an Option to take, and those kept.
  let save = null, from = 0, at = null;
  const made = { left: 0, right: 0 }, banked = [];
  const tracer = traceDecisions({ index, explore, decided: bank && (({ side, time, offered, worths, pick, running }) => {
    if (!pick || offered.length === 0 || (made[side]++ + index) % bank.every !== 0) return;
    const file = `${bank.name}-${side}-${from}.v8.gz`;
    writeFileSync(join(bank.folder, file), gzipSync(serialize(save)));
    banked.push({ side, t: duel.clock, time, from, at, offered, worths, pick, running, file });
  }) });
  if (bank) mkdirSync(bank.folder, { recursive: true });
  const keep = () => { save = duel.save(); from = duel.steps; at = poseDigest(SIDES.map((side) => duel.duelists[side].built)); };
  const played = await playCase(world, cases.seconds, (built) => {
    duel = built.duel; tracer.watch(duel); const reader = cases.read(built, condition);
    if (bank) keep();
    return { afterStep() {
      reader.afterStep();
      if (bank) keep();
      tracer.afterStep();
    }, get ended() { return reader.ended; }, reading: () => reader.reading() };
  }, {});
  if (isRefused(played)) throw new Error(played.refused);
  const sides = sidesOf(duel, entrants.map((one) => one.id));
  return { protocol, index, condition, ...(explore > 0 ? { explore } : {}), sides, ...tracer.finished(), ...(bank ? { banked } : {}) };
}

parentPort.on("message", async (job) => {
  try { parentPort.postMessage({ result: await playBout(job) }); }
  catch (error) { parentPort.postMessage({ error: error?.stack ?? String(error) }); }
});
