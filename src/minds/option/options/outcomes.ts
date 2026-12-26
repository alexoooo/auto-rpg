import type { Ground, Leaves, Outcome, TakenFrom, TermSources } from "../contract/terms.ts";
import { remembered } from "../../../core/remembered.ts";
import type { Landing } from "../contract/predictors.ts";
import type { Footing } from "../../../skills/framework/menu.ts";
import type { Exit } from "../../../skills/framework/profile/profile.ts";
import type { Situation } from "../contract/situation.ts";
import { atan2, cos, sin } from "../../../core/math/real.ts";
import { given, weaker, type Source } from "../../../skills/framework/profile/source.ts";

/** Leaving the body as it is: nothing changed. */
export const AS_IS: Leaves = Object.freeze({});

/** **Ending one way**: leaving the body as it is (`AS_IS`), for certain. */
export const UNMOVED: readonly Outcome[] = Object.freeze([Object.freeze({ leaves: AS_IS, chance: 1 })]);

/**
 * What a body on its feet takes over an Option's run: the blow coming (`Predictions.danger`) and
 * what the focus's fighting deals it (`Predictions.pressure`). The answer is the weaker of where
 * the two come from.
 */
export const PRESSED: TakenFrom = (at) => weaker(at.predictions.danger.source, at.predictions.pressure.source);
/**
 * What a body lying takes: the blow coming and what a second down costs it in its posture
 * (`Predictions.down`), or what the focus's fighting deals it there. The answer is the weaker of where the two come from.
 */
export const LAIN: TakenFrom = ({ predictions: { danger, down, pressure }, posture }) =>
  weaker(danger.source, (down ? down(posture) : pressure).source);
/** What an Option takes read from the one `source`, wherever it is priced. */
export const takenFrom = (source: Source): TakenFrom => () => source;

/** Where a price's answer comes from where it needs no measuring (`TermSources`): an Option that throws no blow deals nothing, */
export const NO_BLOW = given("it throws no blow");
/** an Option priced over the time it is asked to run runs that long, */
export const AS_ASKED = given("it runs for the time it is asked to");
/** and an Option that moves nothing leaves the body as it is. */
export const STAYS = given("it moves nothing");

/**
 * **`sources` with where the body is left taken from `leaves`** (`TermSources.leaves`): `sources`
 * itself where it says so already; made once a pair.
 */
export const leavingBy = remembered((sources: TermSources) =>
  remembered((leaves: Source): TermSources => sources.leaves === leaves ? sources : Object.freeze({ ...sources, leaves })));

/** No motion over the ground. */
export const STILL: Ground = Object.freeze({ x: 0, z: 0 });

/**
 * **Up, or fallen**: leaving the body as `up` says in the share it stays up, and in the share
 * `down` lying still as `lands` shares its falls out (`Landing`); one outcome where it stays up.
 */
export function upOrDown(up: Leaves, down: number, lands: readonly Landing[]): readonly Outcome[] {
  if (!(down > 0)) return up === AS_IS ? UNMOVED : [{ leaves: up, chance: 1 }];
  const falls = Math.min(1, down);
  const fallen = lands.map(({ posture, share }): Outcome => ({ leaves: { posture, velocity: STILL }, chance: falls * share }));
  return down >= 1 ? fallen : [{ leaves: up, chance: 1 - down }, ...fallen];
}

/** Whether `leaves` changes nothing (`AS_IS`). */
export const unchanged = (leaves: Leaves): boolean => leaves.where === undefined && leaves.around === undefined
  && leaves.facing === undefined && leaves.posture === undefined && leaves.velocity === undefined && leaves.grace === undefined
  && leaves.struck === undefined;

/**
 * **Where the body stands `range` m head to head from the focus of `at`**: on the line from the
 * focus through where it stands at `at` (the way it faces, back, where it stands on the focus's
 * centre), facing the focus.
 */
export function along(at: Situation, range: number): Footing {
  const focus = at.focus!;
  const where = at.where;
  const apart = at.apart;
  const to = Math.max(0, range + apart - at.range);
  const x = apart > 0 ? (where.x - focus.centre.x) / apart : -sin(where.face);
  const z = apart > 0 ? (where.z - focus.centre.z) / apart : -cos(where.face);
  return { x: focus.centre.x + x * to, z: focus.centre.z + z * to, face: atan2(-x, -z) };
}

/**
 * **Where an Option leaves the body by its trials' exit** (`Expected.exit`) from `at`, as `leaves`
 * says but for where: where it stands in the share of its trials that ended within `ARRIVED` of
 * where they began centre to centre (`stays`), else as much further from the focus as the rest
 * moved (`moved`, m), on the line from the focus through it (`along`); where its trials do not
 * say, where it stands. Down in the share `down`, lying as `lands` shares its falls out (`upOrDown`).
 */
export function exitOutcomes(
  at: Situation,
  exit: Exit | undefined,
  down: number,
  lands: readonly Landing[],
  leaves: Omit<Leaves, "where"> = {},
): readonly Outcome[] {
  const stays = exit?.stays ?? 1;
  const here = { ...leaves, where: along(at, at.range) };
  if (!(stays < 1)) return upOrDown(here, down, lands);
  const there = { ...leaves, where: along(at, at.range + (exit?.moved ?? 0)) };
  if (!(stays > 0)) return upOrDown(there, down, lands);
  return upOrDown(here, down, lands).flatMap((one) => one.leaves === here
    ? [{ leaves: here, chance: one.chance * stays }, { leaves: there, chance: one.chance * (1 - stays) }]
    : [one]);
}
