/**
 * **The outcome model**: from here, doing this, what an act brings: what it deals and takes, how
 * long it runs, where it leaves the body and whether it falls (`ProfileReading`). An Option asks
 * it and reads no table of its own; which kind answers is its mind's (its predictions part). The
 * kinds are its trials nearest the start (`nearestTrials`), a form fitted to its trials
 * (`writtenForms`), and a predictor of each skill fitted offline (`predicted`). One that has no
 * act answers none, and the Option prices it by hand.
 */
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { formReading } from "./form.ts";
import { profileAgainst } from "./profile/across.ts";
import { profilesFor } from "./profile/lookup.ts";
import { readProfile, type ProfileReading } from "./profile/reading.ts";
import { type Measured, type Postures, type Profile } from "./profile/profile.ts";
import type { Change } from "./profile/source.ts";
import type { ActTable, Predictor } from "./predictor/predictor.ts";
import { predictedReading, staleOf } from "./predictor/reading.ts";
import { remembered } from "../../core/remembered.ts";
import { STANDING } from "./profile/profile.ts";

/** What an outcome model has of one act, as one body's mind asks it (`OutcomeModel.act`). */
export interface ActOutcomes {
  /** What has changed since what it answers from was measured (`changes`); none where it is fresh. */
  readonly stale: readonly Change[];
  /** The profiles it answers from: what a foe of the same make is modelled by (`StrikeModel.profiles`). */
  readonly read: readonly Profile[];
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

/** An outcome model's profiles, by the table of acts they are of. */
export type Tables = Readonly<Partial<Record<ActTable, readonly Profile[]>>>;

/**
 * **An act's profile among `tables`' read by `readAs`**: as it was measured where one is fresh,
 * else stale (`profilesFor`), against the struck body's where one was (`profileAgainst`).
 */
function profilesReadBy(tables: Tables, readAs: typeof readProfile): OutcomeModel {
  return {
    act(table, asked) {
      const found = profilesFor(tables[table] ?? [], asked);
      if (!found) return null;
      const read = found.read;
      return {
        stale: found.stale, read,
        reading(struck, spec, postures) {
          const profile = profileAgainst(read, struck);
          return profile ? readAs(profile, spec, postures) : null;
        },
      };
    },
  };
}

/** **The nearest trials**: an act's profile (`profilesReadBy`) read by its trials nearest the start asked at (`readProfile`). */
export const nearestTrials = (tables: Tables): OutcomeModel => profilesReadBy(tables, readProfile);

/** **The written forms**: an act's profile (`profilesReadBy`) read by a form fitted to its trials (`formReading`). */
export const writtenForms = (tables: Tables): OutcomeModel => profilesReadBy(tables, formReading);

/** An outcome model's predictors, by the table of acts they are of. */
export type PredictorTables = Readonly<Partial<Record<ActTable, readonly Predictor[]>>>;

/**
 * **The predictors**: of an act's table, the predictor of the skill asked (`Measured.skill`),
 * thrown with the limb asked where it was thrown with any (`Predictor.limbs`), read for the body,
 * the body struck and the postures asked at the settings asked (`predictedReading`), each reading
 * made once for the four; what has changed since it was fitted (`staleOf`). It answers from no
 * profile (`ActOutcomes.read`). None of a table it holds no predictors of, or a skill or limb none of them is of.
 */
export function predicted(tables: PredictorTables): OutcomeModel {
  return {
    act(table, asked) {
      const limb = asked.limb ?? null, predictor = tables[table]?.find((one) => one.skill === asked.skill && (limb === null ? one.limbs.length === 0 : one.limbs.includes(limb)));
      if (!predictor) return null;
      const readings = remembered((spec: BodySpec) => remembered((struck: BodySpec | null) => remembered((own: string) => remembered((target: string) =>
        predictedReading(predictor, spec, struck, { own, target }, asked, limb)))));
      return { stale: staleOf(predictor, asked), read: [], reading: (struck, spec, postures = STANDING) => readings(spec)(struck)(postures.own)(postures.target) };
    },
  };
}

/** **`models` by the table of acts each answers** (`ActTable`): an act of a table none answers is answered by none. */
export const byTable = (models: Readonly<Record<ActTable, OutcomeModel>>): OutcomeModel => ({ act: (table, asked) => models[table].act(table, asked) });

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
        stale: act.stale, read: act.read,
        reading(struck, spec, postures) {
          const reading = act.reading(struck, spec, postures);
          return reading && Object.create(reading, { expect: { value: (at: Parameters<ProfileReading["expect"]>[0], body: BodySpec | null) => {
            const expected = reading.expect(at, body);
            return expected && { ...expected, recovers: 0 };
          } } }) as ProfileReading;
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
        stale: act.stale, read: act.read,
        reading(struck, spec, postures) {
          const reading = act.reading(struck, spec, postures);
          return reading && Object.create(reading, { expect: { value: (at: Parameters<ProfileReading["expect"]>[0], body: BodySpec | null) => {
            const expected = reading.expect(at, body), own = expected?.exit?.own;
            return own === undefined ? expected : { ...expected!, exit: { ...expected!.exit, stays: 0, moved: own } };
          } } }) as ProfileReading;
        },
      };
    },
  };
}
