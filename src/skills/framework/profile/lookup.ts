/**
 * **The profiles a body reads for a skill**, found by the question they answer (`Measured`,
 * `measuredOn`) and by the body's stature (`nearestStature`): its own, fresh, else stale
 * (`changes`), else the nearest body's.
 */
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { ActionConfig, ExecutorEntry } from "../../config.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import { chosenVariation } from "../variations.ts";
import type { Measured, Profile } from "./profile.ts";
import type { Change } from "./source.ts";

/** The settings a profile is measured at, as a profile records them (`Measured`): a mind's rate and a command's delay are absent where they are the world's rate and none. */
export type Settings = Pick<Measured, "hz" | "reaction" | "rate" | "delay">;

/** **The steps a body's command waited** where `measured` was measured: its `delay`, else none. */
const delayOf = (measured: Settings): number => measured.delay ?? 0;

/** **The rate the mind's driver ran at** where `measured` was measured, Hz: its `rate`, else the world's. */
const rateOf = (measured: Settings): number => measured.rate ?? measured.hz;

/** The executor among `executors` that `action` names; undefined where it names none of them. */
const executorOf = (executors: readonly ExecutorEntry[], action: ActionConfig): ExecutorEntry | undefined => executors.find((entry) => entry.name === action.executor);

/**
 * **The skill a strike's profile is found by** (`Measured.skill`): the skill `action`'s executor
 * among `executors` runs and the variation of it a body of `spec` runs (`chosenVariation`), as its
 * character holds it (`skill/variation`, `BodySpec.skills`); the action's executor's name where it
 * names none of them.
 */
export function strikeSkill(spec: BodySpec, executors: readonly ExecutorEntry[], action: ActionConfig): string {
  const executor = executorOf(executors, action);
  return executor ? `${executor.kind}/${chosenVariation(spec, executor.kind, executor) ?? ""}` : action.executor;
}

/** **The skill a ground technique's profile is found by** (`Measured.skill`): `technique`'s kind and the variation of it a body of `spec` runs, as its character holds it (`skill/variation`). */
export const techniqueSkill = (spec: BodySpec, technique: PartConfig): string => `${technique.kind}/${chosenVariation(spec, technique.kind, technique) ?? ""}`;

/** **What a profile is asked of**: its skill (`strikeSkill`, `techniqueSkill`), and the limb it is thrown with, null with none. */
export interface SkillAsked {
  readonly skill: string;
  readonly limb: string | null;
}

/** **What a body is measured at**: its world's rate, Hz; its senses' reaction time, s (null for none); its mind's driver's rate, Hz; its command's delay, steps. */
export interface MeasuredAt {
  readonly hz: number;
  readonly reaction: number | null;
  readonly rate: number;
  readonly delay: number;
}

/** The question (`Measured`) a profile asked of `asked` (`SkillAsked`) answers for a body of `spec` measured at `at` (`MeasuredAt`). */
export function measuredOn(spec: BodySpec, { skill, limb }: SkillAsked, { hz, reaction, rate, delay }: MeasuredAt): Measured {
  return { body: spec.model, stature: spec.stature.value, skill, ...(limb === null ? {} : { limb }), hz, reaction, ...(rate !== hz ? { rate } : {}), ...(delay !== 0 ? { delay } : {}) };
}

/** **Whether a reaction time `now` s reads as `was` s** at `hz`: within half a step, or either unknown. */
export const sameReaction = (was: number | null, now: number | null, hz: number): boolean => was === null || now === null || Math.abs(was - now) <= 1 / 2 / hz;

/** Nothing has changed since a profile was measured. */
const NO_CHANGE: readonly Change[] = Object.freeze([]);

/**
 * **What has changed since what was measured at `was` was measured, for `now`**: each setting it was measured at
 * that is another now. The settings are the world's rate, the mind's rate, the command's delay
 * and the senses' reaction time (the same by `sameReaction`). None where it was measured as it is
 * read. A profile measured at another setting is stale and still read, with these on its source
 * (`Source.stale`), so a stale measurement prices a skill before a guess does.
 */
export function changes(was: Settings, now: Settings): readonly Change[] {
  const reacts = sameReaction(was.reaction, now.reaction, now.hz);
  if (was.hz === now.hz && rateOf(was) === rateOf(now) && delayOf(was) === delayOf(now) && reacts) return NO_CHANGE;
  return [
    ...was.hz === now.hz ? [] : [{ what: "the world's rate, Hz", measured: was.hz, asked: now.hz }],
    ...rateOf(was) === rateOf(now) ? [] : [{ what: "its mind's rate, Hz", measured: rateOf(was), asked: rateOf(now) }],
    ...delayOf(was) === delayOf(now) ? [] : [{ what: "its command's delay, steps", measured: delayOf(was), asked: delayOf(now) }],
    ...reacts ? [] : [{ what: "its senses' reaction time, s", measured: was.reaction, asked: now.reaction }],
  ];
}

/**
 * A skill's profiles looked up (`profilesFor`), one a body it was measured against: those it reads
 * (`read`), and what has changed since they were measured (`stale`, none where they are fresh).
 * Whose trials it reads is on the reading's source (`ProfileReading.source`).
 */
interface Found {
  readonly read: readonly Profile[];
  readonly stale: readonly Change[];
}

/**
 * **The profiles among `profiles` measured on a body of the stature nearest `stature`, m**
 * (`Measured.stature`, the one number of its body a profile records): a body's own where any
 * was measured at its stature, else the nearest body's, which its reading scales by the two
 * statures (`acrossBodies`). None of none.
 */
export function nearestStature(profiles: readonly Profile[], stature: number): readonly Profile[] {
  let least = Infinity;
  for (const profile of profiles) least = Math.min(least, Math.abs(profile.measured.stature - stature));
  return profiles.filter((profile) => Math.abs(profile.measured.stature - stature) === least);
}

/**
 * **The profiles of the skill and limb `now` names** among `profiles` (`Found`), of the body
 * nearest `now`'s stature (`nearestStature`): those measured as it is read, else all of them,
 * stale (`changes`); one a body it was measured against (`profileAgainst` reads the struck
 * body's); null where the skill was never measured with that limb.
 */
export function profilesFor(profiles: readonly Profile[], now: Measured): Found | null {
  const near = nearestStature(profiles.filter((profile) => profile.measured.skill === now.skill && profile.measured.limb === now.limb), now.stature);
  if (!near.length) return null;
  const fresh = near.filter((profile) => changes(profile.measured, now).length === 0);
  return fresh.length ? { read: fresh, stale: NO_CHANGE } : { read: near, stale: changes(near[0]!.measured, now) };
}
