import { scoped } from "../../core/construction.ts";
import { isRefused } from "../../core/refusal.ts";
import type { BuiltBody, BuiltSegment } from "../../core/bodies/build/build-body.ts";
import { commandsBody } from "../../control/body.ts";
import { type CommandedBody } from "../../minds/seat/hosted-body.ts";
import type { World } from "../../core/world/world.ts";
import type { Vector3 } from "../../core/math/vector.ts";
import { recoveryMeasurement } from "./recovery-measurement.ts";
import { observeBody } from "../../control/observation.ts";
import { clockSenses, createSenses } from "../../core/world/senses.ts";
import { standIntent } from "../../skills/framework/intent.ts";
import { STAND_ORDERS } from "../../minds/orders.ts";
import type { Orders } from "../../minds/orders.ts";
import { directMovement } from "../../skills/framework/movement.ts";
import { rulebook } from "../../combat/rulebook.ts";
import { deepFreeze } from "../../core/state.ts";
import { mulberry32 } from "../../core/math/rng.ts";
import type { Actor } from "./actor.ts";
import type { LabAddress } from "./scenarios.ts";
import { groundMeter } from "./ground-meter.ts";
import { shoveBody } from "./stance-mode.ts";
import { dummySpec, hangDummy } from "./targets.ts";
import { CALM, labGusts, startWind } from "./wind.ts";
import { groundEnvironment } from "./ground-environment.ts";
import { addArenaSolids } from "../arena/solids.ts";
import { solidSenses } from "../../core/bodies/object-senses.ts";
import { hypot } from "../../core/math/real.ts";

/**
 * **How a stand is verified**: from its recovery's takeover, upright and loaded on both feet,
 * quiet for `quiet` s (`recoveryMeasurement`); then holding `standing` s and walking forward at
 * `pace` m/s for `walking` s, its host in command at the end and never down meanwhile. A recovery
 * not quiet `cap` s after its takeover has failed; one quiet within `within` s meets the stand-up
 * target's time (`docs/reference/rising.md#the-owners-target`).
 */
export const STAND_CHECK = deepFreeze({ quiet: .5, standing: 2, walking: 1, pace: .3, cap: 30, within: 10 });
/** The stand-up target's shove: N s for each kg of the body, once, at the chest. */
const TARGET_SHOVE = 1.5;
/** A held shove is repeated harder to establish a fall, doubling at each retry. */
export function shoveImpulse(impulse: number, previousShoves: number): number {
  let scaled = impulse;
  for (let i = 0; i < previousShoves; i++) scaled *= 2;
  return scaled;
}
/** A round's falls: sixteen ways round, 22.5 degrees apart, the target's directions. */
export const ROUND_FALLS = 16;
/**
 * When a round's first shove comes, s; how long after a verified stand, or a body back on its
 * feet, the next does; and how long after a shove a body not taken over is counted as not felled.
 */
const ROUND_FIRST = 1;
const ROUND_REST = 1;
const ROUND_UNFELLED = 3;
/**
 * A shoved start's shove, given at 1 s, is given again with doubled impulse the same way
 * `again` s after the last while the body holds it, at most `most` shoves in all: the target's falls are falls, and a body whose
 * stance holds one shove has no stand-up to read.
 */
export const SHOVED = deepFreeze({ first: 1, again: 1.5, most: 3 });
/** When a shoved start's body not taken over is counted as not felled, s: `ROUND_UNFELLED` after its last shove. */
export const SHOVED_UNFELLED = SHOVED.first + SHOVED.again * (SHOVED.most - 1) + ROUND_UNFELLED;
/** How long a round waits after a verdict for a body still down to get up, s, before it ends there. */
const ROUND_DOWN = STAND_CHECK.cap;

/** Reproducible disturbance parameters, with explicit controls taking precedence over the draw. */
export function groundShove(address: Pick<LabAddress, "seed" | "ground">) {
  const random = mulberry32(address.seed);
  const degrees = random() * 360;
  const impulse = 40 + random() * 50;
  return { degrees: address.ground.degrees ?? degrees, impulse: address.ground.impulse ?? impulse };
}

/** The target's shove for `built`, N s: `TARGET_SHOVE` for each kg. */
export const targetImpulse = (built: BuiltBody): number =>
  TARGET_SHOVE * [...built.segments.values()].reduce((sum, part) => sum + part.rigid.mass, 0);

/**
 * Where a stand's verification is: not taken over, rising, holding, walking, or its verdict: stood,
 * down after it was verified, up but not its host's at the end, or not quiet by the cap.
 */
type CheckStage = "standing" | "rising" | "holding" | "walking" | "stood" | "fell after verification" | "failed" | "cap";

/**
 * What a stand's verification reads of a body: it, its muscles and world, when its rise has taken
 * it over, and whether its host has it at the end.
 */
interface Checked {
  readonly body: Pick<CommandedBody, "built" | "muscles">;
  readonly world: World;
  takenOver(): boolean;
  inCommand(): boolean;
}

/**
 * The Lab actor's body as a stand's verification reads it: taken over while a sub-mind has it, or
 * once it is down, its mind getting up by its own skills; its host's again in command.
 */
const actorChecked = ({ body, world }: Actor): Checked =>
  ({ body, world, takenOver: () => !commandsBody(body) && body.holder !== "nobody" || body.down, inCommand: () => commandsBody(body) });

/** What a stand's verification has read so far (`standCheck`). */
export interface StandState {
  /** When the body's recovery took over, s of world time; null before. */
  takeover: number | null;
  /** When the stand was verified, s of world time; null before. */
  verifiedAt: number | null;
  /** The time from takeover to the verified stand, s; null before. */
  verified: number | null;
  /** How long the body has been ready without a break, s. */
  quiet: number;
  /** Where the walk began; null before it. */
  walkFrom: readonly number[] | null;
  /** How far the walk went on the ground, m; null before it ended. */
  walked: number | null;
  stage: CheckStage;
  /** What the check asks of the body's mind now. */
  orders: Orders;
}

/** A stand's verification (`standCheck`): its state, sampled once a step, and whether it is over. */
export interface StandVerification {
  readonly state: StandState;
  done(): boolean;
  orders(): Orders;
  /** Starts afresh, for the next fall. */
  reset(): void;
  sample(): void;
}

/**
 * **A stand's verification** (`STAND_CHECK`) of `checked`, read once a step after the meter: what
 * the Lab's readout shows and the fall beds count. `orders` are what the check asks of the body's
 * mind: standing, then the walk.
 */
export function standCheck(checked: Checked, cap: number): StandVerification {
  const { body, world } = checked;
  const built = body.built;
  const measure = recoveryMeasurement(built, observeBody(built, body.muscles, world, clockSenses(world), { contactPatches: true }));
  const fresh = (): StandState => ({
    takeover: null,
    verifiedAt: null,
    verified: null,
    quiet: 0,
    walkFrom: null,
    walked: null,
    stage: "standing",
    orders: STAND_ORDERS,
  });
  const state = fresh();
  const done = () => state.stage === "stood" || state.stage === "fell after verification"
    || state.stage === "failed" || state.stage === "cap";
  return {
    state, done,
    orders: () => state.orders,
    reset() { Object.assign(state, fresh()); },
    sample() {
      if (done()) return;
      if (state.takeover === null && checked.takenOver()) {
        state.takeover = world.time;
        state.stage = "rising";
      }
      const reading = measure();
      if (state.takeover !== null && state.verifiedAt === null) {
        state.quiet = reading.ready ? state.quiet + world.dt : 0;
        if (state.quiet + 1e-9 >= STAND_CHECK.quiet) {
          state.verifiedAt = world.time;
          state.verified = world.time - state.takeover;
          state.stage = "holding";
        }
      } else if (state.verifiedAt !== null) {
        if (reading.observation.down) {
          state.stage = "fell after verification";
          state.orders = STAND_ORDERS;
          return;
        }
        if (world.time - state.verifiedAt + 1e-9 >= STAND_CHECK.standing) {
          state.walkFrom ??= [...reading.observation.centre];
          state.orders = { ...STAND_ORDERS, move: { kind: "direct", direction: { x: 0, z: 1 } }, pace: STAND_CHECK.pace };
          state.stage = "walking";
        }
        if (world.time - state.verifiedAt + 1e-9 >= STAND_CHECK.standing + STAND_CHECK.walking) {
          const centre = reading.observation.centre;
          const from = state.walkFrom!;
          state.walked = hypot(centre[0] - from[0], centre[2] - from[2]);
          state.stage = checked.inCommand() ? "stood" : "failed";
          state.orders = STAND_ORDERS;
          return;
        }
      }
      if (state.takeover !== null && state.verifiedAt === null && world.time - state.takeover >= cap) state.stage = "cap";
    },
  };
}

/**
 * One fall of a round: its direction, the time from takeover to a verified stand (null where it
 * failed), and how it ended: not felled, or the check's verdict.
 */
interface RoundFall {
  readonly degrees: number;
  readonly verified: number | null;
  readonly end: CheckStage
}

/**
 * Run a placed, dropped or shoved body through its own selected mind and read its ground history.
 * Each stand is verified (`STAND_CHECK`). A round shoves the body as the stand-up target does
 * (`TARGET_SHOVE`), sixteen ways round one after another (`ROUND_FALLS`), each once it stands
 * again; a body still down `ROUND_DOWN` s after a verdict ends the round. `cap` is the check's, s.
 */
export function startGround(actor: Actor, address: LabAddress, options: {
  readonly pushed?: (segment: BuiltSegment, impulse: Vector3, at: Vector3) => void;
  readonly hears?: (built: BuiltBody) => { dispose(): void };
  readonly cap?: number;
} = {}) {
  const { body, world } = actor;
  const target = address.ground.foe ? dummySpec(body.built.spec) : null;
  if (isRefused(target)) return target;
  return scoped((scope) => {
    const hub = scope.own(createSenses(world));
    const environment = groundEnvironment(address.ground.level);
    const fixed = addArenaSolids(world.physics, environment.solids);
    for (const collider of fixed) scope.own(collider);
    const senses = hub.add({
      id: "ground-body",
      side: "ground-body",
      built: body.built,
      out: () => false,
      down: () => body.commanded.view.down,
      ...(environment.solids.length ? { solids: solidSenses(environment.solids) } : {}),
    });
    const dummy = scope.own(target ? hangDummy(world, target, [0, .5, address.ground.foe!], rulebook("arena")) : null);
    scope.own(dummy ? options.hears?.(dummy.fighter.built) : null);
    if (dummy) hub.add({ id: "ground-foe", side: "ground-foe", built: dummy.fighter.built, out: () => false });
    const check = standCheck(actorChecked(actor), options.cap ?? STAND_CHECK.cap);
    const driven = actor.drive({ decide: () => standIntent(0) }, {
      senses,
      orders: () => environment.approach && address.ground.start === "shoved" && world.time < ROUND_FIRST
        ? { ...STAND_ORDERS, move: directMovement(environment.approach.x, environment.approach.z), pace: STAND_CHECK.pace }
        : check.orders(),
    });
    if (isRefused(driven)) return driven;
    const { skills } = driven;
    const shoving = shoveBody(body, world, () => skills.report.legs.heading, options.pushed);
    const shove = groundShove(address);
    if (isRefused(shoving)) return shoving;
    scope.own(shoving);
    const wind = startWind(body.built, world, address.ground.gusts ? labGusts(address.model) : CALM, address.seed);
    if (isRefused(wind)) return wind;
    scope.own(wind);
    const meter = groundMeter(body, world, body.built.spec.attributes.steadiness.value);
    const round = address.ground.start === "round";
    const state = {
      actor: actor.state,
      check: check.state,
      meter: meter.state,
      shoving: shoving.state,
      wind: wind.state,
      status: "running" as "running" | "landed standing" | "cap" | "round done" | "round ended down",
      shoved: false,
      falls: [] as RoundFall[],
      next: round ? ROUND_FIRST : null as number | null,
      shovedAt: null as number | null,
      verdictAt: 0,
      shoves: 0,
    };
    const roundImpulse = targetImpulse(body.built);
    scope.own(world.afterStep(() => {
      if (address.ground.start !== "shoved") return;
      const shoveAgain = state.shoved && check.state.takeover === null && !body.commanded.view.down
        && state.shoves < SHOVED.most && world.time - state.shovedAt! >= SHOVED.again;
      if (!state.shoved && world.time >= SHOVED.first || shoveAgain) {
        shoving.shove(shoveImpulse(shove.impulse, state.shoves), shove.degrees);
        state.shoved = true;
        state.shovedAt = world.time;
        state.shoves++;
      }
    }));
    scope.own(world.afterStep(() => {
      meter.sample();
      if (address.ground.start === "dropped" && meter.state.from === null && world.time >= 3) state.status = "landed standing";
      if (meter.state.from !== null && meter.state.handback === null && world.time - meter.state.from >= 30
        && state.status === "running" && !round) {
        state.status = "cap";
        meter.cap();
      }
    }));
    scope.own(world.afterStep(() => {
      check.sample();
      if (!round) return;
      if (state.status !== "running") return;
      const unfelled = check.state.takeover === null && state.shovedAt !== null && world.time - state.shovedAt >= ROUND_UNFELLED;
      if ((check.state.takeover !== null && check.done() || unfelled) && state.next === null) {
        state.falls.push({
          degrees: state.falls.length * 360 / ROUND_FALLS,
          verified: check.state.stage === "stood" ? check.state.verified : null,
          end: check.state.stage,
        });
        state.shovedAt = null;
        if (state.falls.length >= ROUND_FALLS) {
          state.status = "round done";
          return;
        }
        state.next = Infinity;
        state.verdictAt = world.time;
      }
      if (state.next === Infinity && world.time - state.verdictAt >= ROUND_DOWN && (!commandsBody(body) || body.commanded.view.down)) {
        state.status = "round ended down";
        return;
      }
      // The next shove comes once the body is its host's again and on its feet.
      if (state.next === Infinity && commandsBody(body) && !body.commanded.view.down) state.next = world.time + ROUND_REST;
      if (state.next !== null && world.time >= state.next) {
        state.next = null;
        state.shovedAt = world.time;
        check.reset();
        meter.beginFall();
        shoving.shove(roundImpulse, state.falls.length * 360 / ROUND_FALLS);
      }
    }));
    const roundSummary = () => {
      const stood = state.falls.flatMap((f) => f.verified === null ? [] : [f.verified]);
      const sorted = [...stood].sort((a, b) => a - b);
      // Failures count at the cap, as the target's median counts them.
      const all = state.falls.map((f) => f.verified ?? STAND_CHECK.cap).sort((a, b) => a - b);
      const middle = all.length >> 1;
      return {
        falls: state.falls.length,
        of: ROUND_FALLS,
        stood: stood.length,
        within: sorted.filter((t) => t <= STAND_CHECK.within).length,
        median: all.length ? (all.length % 2 ? all[middle]! : (all[middle - 1]! + all[middle]!) / 2) : null,
      };
    };
    scope.own(actor);
    return {
      body, meter, dummy, state, check, environment,
      frame: () => ({
        ...meter.frame(),
        level: address.ground.level,
        status: state.status,
        check: { ...check.state },
        round: round ? roundSummary() : null,
      }),
      shove() {
        // An explicit shove replaces the pending automatic start and its retries; every click is one shove.
        state.shoved = true;
        state.shovedAt = world.time;
        state.shoves = SHOVED.most;
        meter.beginFall();
        check.reset();
        state.status = "running";
        shoving.shove(shove.impulse, shove.degrees);
      },
      dispose: scope.dispose,
    };
  });
}
