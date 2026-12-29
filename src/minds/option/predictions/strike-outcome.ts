import { otherSide, pairedSegment, SIDES, type PairedLimb } from "../../../core/bodies/bilateral.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { jointAt, validJoint, type JointTrees } from "../../../core/data/joint-trees.ts";
import { handSet } from "../../../core/hand-set.ts";
import { hypot } from "../../../core/math/real.ts";
import { remembered } from "../../../core/remembered.ts";
import { deepFreeze } from "../../../core/state.ts";
import { nearestBody, validBodies, type MeasuredBody } from "../../../skills/framework/profile/measured-body.ts";
import type { Exit, Origin } from "../../../skills/framework/profile/profile.ts";
import type { StrikeOutcome, StrikeOutcomes } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { graceAt } from "../situation/reach-memory.ts";
import { stanceOf, type Stance } from "./strike-stance.ts";
import { byFacing, stateReader, stateValueSource, type Reading } from "./value/state-value.ts";

/** **The strikes whose outcomes are fitted**, by skill (`Measured.skill`), and the data each is read from. */
export const STRIKE_OUTCOMES = deepFreeze({
  "straight-punch/moving": "moving-punch-outcome",
  "straight-punch/head": "head-punch-outcome",
  "low-kick/swing": "low-kick-outcome",
} as const);

/** **The line from the body to the foe** (`frameOf`): its unit along (`ux`, `uz`), and a motion over the ground in it (`into`). */
interface LineFrame {
  readonly ux: number;
  readonly uz: number;
  readonly into: (x: number, z: number) => readonly [number, number];
}

/**
 * **The line from the body to the foe in `r`**: its unit along, and `(x, z)` over the ground in it
 * (`along`, `across`: to the body's right as it faces the foe).
 */
export function frameOf(r: Reading): LineFrame {
  const dx = r.foeAt[0] - r.at[0];
  const dz = r.foeAt[1] - r.at[1];
  const d = hypot(dx, dz) || 1;
  const ux = dx / d;
  const uz = dz / d;
  return { ux, uz, into: (x, z) => [x * ux + z * uz, x * uz - z * ux] };
}

/** What a strike's outcome reads of the two bodies, mirrored to a right limb's strike (`strikeState`). */
const STATE = deepFreeze([
  "apart", "along", "across", "foeAlong", "foeAcross", "around",
  "foeLift", "foeTilt", "foeLong", "foeWide", "foeClosing", "foeReach", "foeDown",
]);
/** What it reads of each of the two segments the body's limbs hang from, in the spec's order (`Stance.bases`). */
const BASE = deepFreeze(["face", "turn", "x", "y", "z"]);
/** What it reads of the striking limb, and of the one across from it (`Stance.effectors`). */
const LIMB = deepFreeze(["x", "y", "z", "vx", "vy", "vz"]);
/** What it reads of the stance (`strikeStance`). */
const STANCE = deepFreeze([
  ...["base", "base2"].flatMap((part) => BASE.map((name) => `${part}.${name}`)),
  ...["limb", "limb2"].flatMap((part) => LIMB.map((name) => `${part}.${name}`)),
]);

/** **Everything a strike's outcome reads**, by name: the two bodies, then the stance it starts from. */
export const STRIKE_FEATURES = deepFreeze([...STATE, ...STANCE]);
/** What a fit that learned `facing` reads (`byFacing`). */
const FACING_FEATURES = byFacing(STRIKE_FEATURES);
/** Whether a strike's outcome over `features` reads `facing`; null where they are no strike's. */
export function strikeFacing(features: readonly string[]): boolean | null {
  const named = JSON.stringify(features);
  return named === JSON.stringify(STRIKE_FEATURES) ? false : named === JSON.stringify(FACING_FEATURES) ? true : null;
}

/** **What a strike's outcome answers**, in order: how long it held its limb, s, and the life dealt and taken meanwhile. */
export const STRIKE_ANSWERS = deepFreeze(["seconds", "dealt", "taken"]);

/** The limb across from `limb`, null where it is not one of a pair. */
function acrossFrom(limb: string): string | null {
  for (const side of SIDES) for (const paired of ["hand", "foot"] satisfies PairedLimb[]) {
    if (limb === pairedSegment(paired, side)) return pairedSegment(paired, otherSide(side));
  }
  return null;
}

/** 1 for a strike with `limb` on the right or on neither side, -1 on the left: what lies across is read times it. */
const handed = (limb: string): number => limb.endsWith(".left") ? -1 : 1;

/** **The two bodies in `r` as a strike with `limb` reads them** (`STATE`), its `facing` in the place of its `around` where `facing`. */
export function strikeState(r: Reading, limb: string, facing: boolean): number[] {
  const side = handed(limb);
  const { into } = frameOf(r);
  const [along, across] = into(r.velocity[0], r.velocity[1]);
  const [foeAlong, foeAcross] = into(r.foeVelocity[0], r.foeVelocity[1]);
  const around = facing ? r.facing : r.around;
  return [r.apart, along, side * across, foeAlong, side * foeAcross, side * around, ...r.foeShape, r.foeDown ? 1 : 0];
}

/** **The stance as a strike with `limb` reads it** (`STANCE`): zeros for a segment the body has not or has lost. */
export function strikeStance({ effectors, bases }: Pick<Stance, "effectors" | "bases">, limb: string): number[] {
  const side = handed(limb);
  const other = acrossFrom(limb);
  const base = ([, face, turn, x, y, z]: readonly [string, ...number[]]) => [side * face!, side * turn!, x!, side * y!, z!];
  const end = (name: string | null) => {
    const found = effectors.find(([one]) => one === name);
    if (!found) return LIMB.map(() => 0);
    const [, x, y, z, vx, vy, vz] = found;
    return [x!, side * y!, z!, vx!, side * vy!, vz!];
  };
  return [0, 1].flatMap((k) => bases[k] ? base(bases[k]) : BASE.map(() => 0)).concat(end(limb), end(other));
}

/** What a body did just before a strike: nothing or a walk, a strike with the same limb, one with another. */
type Before = "first" | "same" | "other";

/** What came before a strike with `limb` that follows one with `struck`, null none. */
export const beforeOf = (struck: string | null, limb: string): Before => struck === null ? "first" : struck === limb ? "same" : "other";

/** A motion over the ground: along the way to the foe and across it, and the share of the velocity the strike starts at that adds to it. */
interface Carried {
  readonly along: number;
  readonly across: number;
  readonly share: number;
}

const FITTED_HP = handSet({
  name: "FITTED_HP", sort: "own",
  says: "The hit points the life a strike's fit answers is a share of, HP: the Warrior's, whose bouts against his like it is made from.",
  value: 6,
});

/**
 * **What a strike brought** (`research/minds/strike-fit.mjs`, from the fight record): boosted trees
 * over `STRIKE_FEATURES`, or `FACING_FEATURES`, reading how long the strike held its limb, and the life the striker dealt
 * and took meanwhile, of every strike carried through, its misses and stalls among them.
 */
export interface StrikeOutcomeFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly features: readonly string[];
  /** The trees, each leaf an answer for each of `STRIKE_ANSWERS`. */
  readonly trees: JointTrees;
  /** The stance (`STANCE`) such a strike started from, by what came before it: read at a state a search imagines. */
  readonly starts: Readonly<Record<Before, readonly number[]>>;
  /**
   * Where it left the two, of those the body stayed up through: the share that stayed, and how much
   * further apart the rest were (`trialExit`).
   */
  readonly exit: Required<Pick<Exit, "stays" | "moved">>;
  /** The velocity it left the body with, m/s. */
  readonly left: Carried;
  /** The share of the strikes that ended with the body down. */
  readonly down: number;
}

const numbers = (value: unknown, count: number): boolean =>
  Array.isArray(value) && value.length === count && value.every((one) => Number.isFinite(one));

const validCarried = (value: Carried | undefined): boolean =>
  !!value && [value.along, value.across, value.share].every(Number.isFinite);

/** Whether `value` is a strike's outcome over today's features. */
export const validStrikeOutcome = (value: unknown): value is StrikeOutcomeFit => {
  const v = value as StrikeOutcomeFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies)
    && Array.isArray(v.features) && strikeFacing(v.features) !== null
    && validJoint(v.trees, STRIKE_ANSWERS.length)
    && !!v.starts && (["first", "same", "other"] as const).every((before) => numbers(v.starts[before], STANCE.length))
    && !!v.exit && v.exit.stays >= 0 && v.exit.stays <= 1 && Number.isFinite(v.exit.moved)
    && validCarried(v.left) && v.down >= 0 && v.down <= 1;
};

/**
 * **What the body's strikes bring, as measured** (`StrikeOutcomes`), for the body `body` (found by
 * its numbers, `nearestBody`), from `fits` by skill: a strike starts from the stance the body has
 * now, or at a state a search imagines from the one such strikes started from (`starts`). A blow
 * takes hit points, so the life a fit says it takes is as much more of a body with fewer than the
 * bodies it was made on (`FITTED_HP`), the foe or its own.
 */
export function strikeOutcomes(fits: Readonly<Record<string, StrikeOutcomeFit>>, body: BodySpec): StrikeOutcomes {
  const stance = remembered((at: Situation) => stanceOf(body, at.sight.view, at.focus!.centre));
  return (skill, limb): StrikeOutcome | null => {
    const fit = fits[skill];
    return fit && nearestBody(fit.bodies, body) ? outcomeOf(fit, body, limb, stance) : null;
  };
}

function outcomeOf(fit: StrikeOutcomeFit, body: BodySpec, limb: string, stance: (at: Situation) => Stance): StrikeOutcome {
  const side = handed(limb);
  const facing = strikeFacing(fit.features) === true;
  const sourceOf = stateValueSource(fit.bodies, body);
  const readingAt = stateReader(body);
  /** `carried` at the velocity the body has in `r`, over the ground. */
  const over = (r: Reading, carried: Carried) => {
    const { ux, uz, into } = frameOf(r);
    const [along, across] = into(r.velocity[0], r.velocity[1]);
    const far = carried.along + carried.share * along;
    const aside = side * carried.across + carried.share * across;
    return { x: far * ux + aside * uz, z: far * uz - aside * ux };
  };
  return {
    down: fit.down,
    exit: fit.exit,
    source: (at) => sourceOf(at.focus),
    brings(at) {
      const reading = sourceOf(at.focus) && readingAt(at, graceAt(at), []);
      if (!reading) return null;
      const start = at.struck === undefined ? strikeStance(stance(at), limb) : fit.starts[beforeOf(at.struck, limb)];
      const x = [...strikeState(reading, limb, facing), ...start];
      const [seconds, dealt, taken] = jointAt(fit.trees, x);
      return {
        seconds: Math.max(0, seconds!),
        dealt: Math.max(0, dealt!) * FITTED_HP / at.focus!.spec.wounds.hp.value,
        taken: Math.max(0, taken!) * FITTED_HP / body.wounds.hp.value,
      };
    },
    leaves: (at) => ({ velocity: over(readingAt(at, graceAt(at), [])!, fit.left), struck: limb }),
  };
}
