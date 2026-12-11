/**
 * **The outcome model**: from here, doing this, what an act brings: what it deals and takes, how
 * long it runs, where it leaves the body and whether it falls (`ProfileReading`). An Option asks
 * it and reads no table of its own: a predictor of each skill fitted offline to its drills'
 * trials (`predicted`). One that has no act answers none, and the Option prices it by hand.
 */
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { ProfileReading } from "./profile/reading.ts";
import type { Measured, Postures } from "./profile/profile.ts";
import type { Change } from "./profile/source.ts";
import type { ActTable, Predictor } from "./predictor/predictor.ts";
import { predictedReading, staleOf } from "./predictor/reading.ts";
import { remembered } from "../../core/remembered.ts";
import { STANDING } from "./profile/profile.ts";

/** What an outcome model has of one act, as one body's mind asks it (`OutcomeModel.act`). */
export interface ActOutcomes {
  /** What has changed since what it answers from was measured (`changes`); none where it is fresh. */
  readonly stale: readonly Change[];
  /**
   * What it answers against a body of `struck` (the first it has where null) for a body of `spec`
   * standing as `postures`; null where it has nothing against it.
   */
  reading(struck: BodySpec | null, spec: BodySpec, postures?: Postures): ProfileReading | null;
}

/** **An outcome model**: what it has of an act measured as `asked` is (`Measured`); null where it has none. */
export interface OutcomeModel {
  act(table: ActTable, asked: Measured): ActOutcomes | null;
}

/** An outcome model's predictors, by the table of acts they are of. */
export type PredictorTables = Readonly<Partial<Record<ActTable, readonly Predictor[]>>>;

/**
 * **The predictors**: of an act's table, the predictor of the skill asked (`Measured.skill`),
 * thrown with the limb asked where it was thrown with any (`Predictor.limbs`), read for the body,
 * the body struck and the postures asked at the settings asked (`predictedReading`), each reading
 * made once for the four; what has changed since it was fitted (`staleOf`). None of a table it
 * holds no predictors of, or a skill or limb none of them is of.
 */
export function predicted(tables: PredictorTables): OutcomeModel {
  return {
    act(table, asked) {
      const limb = asked.limb ?? null;
      const predictor = tables[table]?.find((one) =>
        one.skill === asked.skill && (limb === null ? one.limbs.length === 0 : one.limbs.includes(limb)));
      if (!predictor) return null;
      const readings = remembered((spec: BodySpec) =>
        remembered((struck: BodySpec | null) =>
          remembered((own: string) =>
            remembered((target: string) => predictedReading(predictor, spec, struck, { own, target }, asked, limb)))));
      return {
        stale: staleOf(predictor, asked),
        reading: (struck, spec, postures = STANDING) => readings(spec)(struck)(postures.own)(postures.target),
      };
    },
  };
}

/**
 * **`model` with an act over at its exit**: a reading expects no recovery after it
 * (`Expected.recovers` 0), where its Option ends at its exit and hands the limb on, as a strike's
 * does at its release (`strikeOption`): the limb comes back under whatever is taken next, and its
 * skill takes it again before it is back. Every other reading as `model`'s.
 */
export function atExit(model: OutcomeModel): OutcomeModel {
  return {
    act(table, asked) {
      const act = model.act(table, asked);
      return act && {
        stale: act.stale,
        reading(struck, spec, postures) {
          const reading = act.reading(struck, spec, postures);
          return reading && Object.create(reading, {
            expect: {
              value: (at: Parameters<ProfileReading["expect"]>[0], body: BodySpec | null) => {
                const expected = reading.expect(at, body);
                return expected && { ...expected, recovers: 0 };
              },
            },
          }) as ProfileReading;
        },
      };
    },
  };
}

/**
 * **`model` with a sway left by its own steps**: where a reading expects its own steps' share of
 * the move (`Exit.own`, a sway's), it leaves the two that much further apart, all of its trials
 * (`stays` 0), not by how far apart its trials ended (`moved`), which holds its trials' foe's
 * moves too: what a body's own act does, beside a foe that stands. Every other reading as `model`'s.
 */
export function ownSteps(model: OutcomeModel): OutcomeModel {
  return {
    act(table, asked) {
      const act = model.act(table, asked);
      return act && {
        stale: act.stale,
        reading(struck, spec, postures) {
          const reading = act.reading(struck, spec, postures);
          return reading && Object.create(reading, {
            expect: {
              value: (at: Parameters<ProfileReading["expect"]>[0], body: BodySpec | null) => {
                const expected = reading.expect(at, body);
                const own = expected?.exit?.own;
                return own === undefined ? expected : { ...expected!, exit: { ...expected!.exit, stays: 0, moved: own } };
              },
            },
          }) as ProfileReading;
        },
      };
    },
  };
}
