import type { GroundTryOutcome } from "../contract/predictors.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { nearestBody, type MeasuredBody, validBodies } from "../../../skills/framework/profile/measured-body.ts";
import type { Origin } from "../../../skills/framework/profile/profile.ts";
import { stateValueSource } from "./value/state-value.ts";

/**
 * What a try of a ground Option begun lying in a posture did: how many tries, their seconds at the
 * mean, and the share that ended in each posture (`[posture, share]`), the likeliest first.
 */
interface TriedFrom {
  readonly tries: number;
  readonly seconds: number;
  readonly ends: readonly (readonly [string, number])[];
}

/**
 * **What the record's tries on the ground did** (`assets/minds/ground-try-outcome.json`, fitted by the
 * measuring command, `research/minds/ground-fit.mjs`): for each way up and regain, by its Option's
 * name, and each posture its tries were begun lying in, what those tries did (`TriedFrom`), of
 * the tries the Minds that played its bouts took; and the bodies those bouts played.
 */
export interface GroundTryOutcomeFit {
  readonly origin: string;
  readonly from?: Origin;
  readonly bodies: readonly MeasuredBody[];
  readonly ways: Readonly<Record<string, Readonly<Record<string, TriedFrom>>>>;
}

/** Whether `value` is ground tries: each posture's tries with their seconds and the share ending in each posture. */
export const validGroundTryOutcome = (value: unknown): value is GroundTryOutcomeFit => {
  const v = value as GroundTryOutcomeFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies) && !!v.ways && typeof v.ways === "object"
    && Object.values(v.ways).every((froms) => !!froms && typeof froms === "object"
      && Object.values(froms).every((tried) => tried.tries > 0 && tried.seconds >= 0
        && Array.isArray(tried.ends) && tried.ends.every((end) => Array.isArray(end) && typeof end[0] === "string" && end[1] >= 0)));
};

/**
 * **Ground tries as a ground Option asks them** (`GroundTryOutcome`), for the body `body`
 * (found by its numbers, `nearestBody`), none where no body they were fitted on holds what this one holds: read where its focus is read
 * as a body they were fitted on too (`fittedOn`) and its Option was measured begun where the body lies; done in the
 * share that ended where it goes, the rest ending where they did.
 */
export function groundTryOutcome(value: GroundTryOutcomeFit, body: BodySpec): GroundTryOutcome | null {
  if (!nearestBody(value.bodies, body)) return null;
  const sourceOf = stateValueSource(value.bodies, body);
  return {
    of(at, name, from, to) {
      const tried = value.ways[name]?.[from];
      const source = tried ? sourceOf(at.focus) : null;
      if (!tried || !source) return null;
      let done = 0;
      const ends: { at: string; share: number }[] = [];
      for (const [end, share] of tried.ends) if (end === to) done += share; else ends.push({ at: end, share });
      return { seconds: tried.seconds, done, ends, source };
    },
    source: (at, name) => value.ways[name] ? sourceOf(at.focus) : null,
  };
}
