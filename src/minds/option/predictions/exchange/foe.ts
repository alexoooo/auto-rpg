/**
 * **A foe's strikes as a body reads them** (`FoeReader`): which strikes a foe of a body is taken to
 * throw and how each is read against this body (`Model`), and the same read as one, a foe
 * throwing one blow at a time, which of them unsensed. By the profiles (`profileFoe`), or by the
 * skills' predictors (`predictedFoe`); a mind's predictions part picks it with its outcome model.
 */
import type { BodySpec } from "../../../../core/bodies/spec/body.ts";
import { reactionSteps } from "../../../../core/bodies/senses.ts";
import { remembered } from "../../../../core/remembered.ts";
import { defaultStrikeLimbs } from "../../../../skills/perception/default-strike-limbs.ts";
import { profilesOn } from "../../../../skills/framework/profile/lookup.ts";
import type { Settings } from "../../../../skills/framework/profile/lookup.ts";
import { EXIT_KEYS, type BodyHeld, type Exit, type Postures, type Profile } from "../../../../skills/framework/profile/profile.ts";
import { profileAgainst } from "../../../../skills/framework/profile/across.ts";
import type { Expected, ProfileReading } from "../../../../skills/framework/profile/reading.ts";
import { foundBy, staler, weaker, type Read, type Source } from "../../../../skills/framework/profile/source.ts";
import { bodyOf, type Predictor } from "../../../../skills/framework/predictor/predictor.ts";
import { nearestOf, predictedReading } from "../../../../skills/framework/predictor/reading.ts";
import type { Guesses } from "../../contract/predictors.ts";
import type { ModelledStrike, Seen } from "../../contract/situation.ts";
import { standIn } from "../by-hand.ts";
import { modelOf, pooled, strikesOf, type Model } from "./model.ts";

/** **How a body reads a foe's strikes**: each against it (`model`), and all read as one (`pooled`), the foe of `foe` standing toward it as `postures`. */
export interface FoeReader {
  model(seen: Seen, foe: BodySpec, postures: Postures): Model;
  pooled(seen: Seen, foe: BodySpec, postures: Postures): Model;
}

/** The settings a foe of `foe` is read at: its reaction time (`reactionSteps`), and this mind's rate and delay, a foe's mind being taken for one like it. */
const foeSettings = (seen: Seen, foe: BodySpec) => ({ hz: seen.hz, reaction: reactionSteps(foe, seen.hz) / seen.hz, rate: seen.rate, delay: seen.delay });

/** A measured strike's source with its rows said to be picked by a rule (`foundBy`); made once a source. */
const BY_RULE = remembered((source: Source): Source => foundBy(source, "rule"));

/**
 * **A foe read by the profiles**: every strike measured at the stature nearest its body's that
 * its limbs throw as they hold, whatever its character holds, which is not sensed (`profilesOn`,
 * `throwable`, each skill's profiles with a limb one strike, `strikesOf`), else this body's own
 * measured (`strikes`), each read by its profile against this body (`modelOf`) at the foe's
 * settings (`foeSettings`) and thrown with the limb it names; and each other limb the foe strikes
 * with (`defaultStrikeLimbs`), left to its guess. A foe none of whose limbs throws a measured
 * strike is read throwing this body's own strikes: a rule picked those rows, not the foe's
 * numbers, and each such reading's source says so (`foundBy`). Read as one, their trials pooled
 * (`pooled`).
 */
export function profileFoe({ strikes: own, measured }: { readonly strikes: readonly ModelledStrike[]; readonly measured: readonly Profile[] }, guesses: Guesses): FoeReader {
  const model = (seen: Seen, foe: BodySpec, postures: Postures) => {
    const on = profilesOn(measured, foe, foeSettings(seen, foe));
    const strikes: readonly ModelledStrike[] = on.length ? strikesOf(on) : own.filter((strike) => profileAgainst(strike.profiles, seen.spec) !== null);
    const thrown = new Set(strikes.flatMap((strike) => strike.limbs)), limbs = defaultStrikeLimbs(foe).filter((limb) => !thrown.has(limb));
    const read = modelOf(seen, { strikes: [...strikes, ...limbs.map((limb) => ({ name: limb, limbs: [limb], profiles: [] }))], striker: foe, struck: seen.spec, postures, guesses });
    return on.length ? read : { ...read, measured: read.measured.map((one) => ({ ...one, source: BY_RULE(one.source) })), reads: read.reads.map((one) => ({ what: one.what, source: BY_RULE(one.source) })) };
  };
  return { model, pooled: (seen, foe, postures) => pooled(model(seen, foe, postures), foe, postures) };
}

/** A strike a foe throws as the predictors read it: its skill's predictor, and the limb it is thrown with, none for a skill of none. */
interface Thrown { readonly predictor: Predictor; readonly limb: string | null }

/** Whether `a` and `b` hold alike at `limb`: neither anything, or each an item of the same mass and reach. */
function limbHoldsAlike(a: BodyHeld | undefined, b: BodyHeld | undefined, limb: string): boolean {
  const x = a?.[limb], y = b?.[limb];
  return x === undefined ? y === undefined : y !== undefined && x.mass === y.mass && x.reach === y.reach;
}

/**
 * **The strikes `predictors` read a foe of `foe` throwing** (`Thrown`): each predictor thrown with
 * each of its limbs the foe strikes with (`defaultStrikeLimbs`) where a body it was fitted on held
 * at that limb what the foe holds there (a skill of no limb, wherever); of every such body, the
 * nearest the foe's numbers (`nearestOf`), and the strikes fitted on it. Found by the body's
 * numbers and what its limbs hold, never its name: a foe holding a sword kicks as a man who held
 * none, and a club's blow is read of no empty hand.
 */
function thrownBy(predictors: readonly Predictor[], foe: BodySpec): readonly Thrown[] {
  const now = bodyOf(foe), limbs = defaultStrikeLimbs(foe);
  const throws = predictors.flatMap((predictor) => (predictor.limbs.length === 0 ? [null] : predictor.limbs.filter((limb) => limbs.includes(limb))).map((limb) =>
    ({ predictor, limb, bodies: predictor.bodies.filter((body) => limb === null || limbHoldsAlike(body.held, now.held, limb)) })));
  const near = nearestOf(throws.flatMap((one) => one.bodies), now);
  return near ? throws.filter((one) => one.bodies.some((body) => body.stature === near.stature && body.mass === near.mass)).map(({ predictor, limb }) => ({ predictor, limb })) : [];
}

/**
 * **A foe read by the skills' predictors**: each strike it is read throwing (`thrownBy`), read by
 * its predictor against this body at the foe's settings (`foeSettings`), its source saying what
 * changed since it was fitted (`Predictor.settings`); each other limb the foe strikes with, left
 * to its guess (`standIn`). Read as one, their mean (`meanReading`), for the reason the profiles'
 * trials were pooled: the most of several noisy readings is too high. Each reading is made once
 * for its bodies, postures and settings.
 */
export function predictedFoe(predictors: readonly Predictor[], guesses: Guesses): FoeReader {
  const thrown = remembered((foe: BodySpec) => thrownBy(predictors, foe));
  const readings = remembered((foe: BodySpec) => remembered((struck: BodySpec) => remembered((own: string) => remembered((target: string) => remembered((settings: string) => {
    const at = JSON.parse(settings) as Settings;
    return thrown(foe).map(({ predictor, limb }) => {
      const reading = predictedReading(predictor, foe, struck, { own, target }, at, limb), source = staler(reading.source(struck), reading.stale(at));
      return { limbs: limb === null ? [] : [limb], reading, source, what: limb === null ? predictor.skill : `${predictor.skill} ${limb}` };
    });
  })))));
  const model = remembered((foe: BodySpec) => remembered((struck: BodySpec) => remembered((own: string) => remembered((target: string) => remembered((settings: string): Model => {
    const read = readings(foe)(struck)(own)(target)(settings), thrownWith = new Set(read.flatMap((one) => one.limbs));
    const unmeasured = defaultStrikeLimbs(foe).filter((limb) => !thrownWith.has(limb));
    const reads: Read[] = [...read.map((one) => ({ what: one.what, source: one.source })), ...unmeasured.map((limb) => ({ what: limb, source: standIn(guesses, "limb", "no skill's predictor of a body like it throws with it") }))];
    return { measured: read.map(({ limbs, reading, source }) => ({ limbs, reading, source })), unmeasured, reads };
  })))));
  const pooledOf = remembered((read: Model): Model => {
    if (read.measured.length < 2) return read;
    let source = read.measured[0]!.source;
    for (const one of read.measured) source = weaker(source, one.source);
    return { ...read, measured: [{ limbs: [...new Set(read.measured.flatMap((one) => one.limbs))], reading: meanReading(read.measured.map((one) => one.reading)), source }] };
  });
  const modelAt = (seen: Seen, foe: BodySpec, postures: Postures): Model => model(foe)(seen.spec)(postures.own)(postures.target)(JSON.stringify(foeSettings(seen, foe)));
  return { model: modelAt, pooled: (seen, foe, postures) => pooledOf(modelAt(seen, foe, postures)) };
}

/** The mean of `values`. */
const mean = (values: readonly number[]): number => { let sum = 0; for (const value of values) sum += value; return sum / values.length; };

/**
 * **`expected` as one** (`Expected`): each number its mean; each end its share of all of them; what
 * letting go costs and each of where they leave the two, the mean of those that say it.
 */
function meanExpected(expected: readonly Expected[]): Expected {
  const of = (key: "done" | "dealt" | "taken" | "seconds" | "recovers" | "down"): number => mean(expected.map((one) => one[key]));
  const ends = new Map<string, number>();
  for (const one of expected) for (const end of one.ends) ends.set(end.at, (ends.get(end.at) ?? 0) + end.share / expected.length);
  const letGo = expected.flatMap((one) => one.letGo ? [one.letGo] : []), exit: { -readonly [K in keyof Exit]: number } = {};
  for (const key of EXIT_KEYS) { const said = expected.flatMap((one) => one.exit?.[key] !== undefined ? [one.exit[key]!] : []); if (said.length) exit[key] = mean(said); }
  return { done: of("done"), dealt: of("dealt"), taken: of("taken"), seconds: of("seconds"), recovers: of("recovers"), down: of("down"), ends: [...ends].map(([at, share]) => ({ at, share })),
    ...(letGo.length ? { letGo: { seconds: mean(letGo.map((one) => one.seconds)), taken: mean(letGo.map((one) => one.taken)) } } : {}), ...(Object.keys(exit).length ? { exit } : {}) };
}

/**
 * **`readings` as one** (`ProfileReading`): it reaches as far as the farthest, its fastest blow
 * the quickest of theirs and its most a second the most of theirs; from a start, what it brings is
 * the mean of those that reach it, and so its rate. From the weakest of their sources; stale as
 * the first that is.
 */
export function meanReading(readings: readonly ProfileReading[]): ProfileReading {
  return {
    reach: (phase) => Math.max(...readings.map((one) => one.reach(phase))),
    expect(at, struck) {
      const each = readings.flatMap((one) => { const expected = one.expect(at, struck); return expected ? [expected] : []; });
      return each.length ? meanExpected(each) : null;
    },
    rate(at, struck) {
      const each = readings.flatMap((one) => { const rate = one.rate(at, struck); return rate === null ? [] : [rate]; });
      return each.length ? mean(each) : null;
    },
    peak: (phase, struck) => Math.max(0, ...readings.map((one) => one.peak(phase, struck))),
    fastest: (phase) => Math.min(...readings.map((one) => one.fastest(phase))),
    source: (struck) => readings.map((one) => one.source(struck)).reduce(weaker),
    stale: (now) => readings.map((one) => one.stale(now)).find((changed) => changed.length > 0) ?? [],
  };
}
