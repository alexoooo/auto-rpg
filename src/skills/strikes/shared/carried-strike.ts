/**
 * **A carried strike as a part**: a hand's blow with what it carries, its settings its body's record of
 * its variation with that item, steered by the record's network where it has a steer. What a family of them
 * shares (the swings', `swing.ts`; the drives', `straight-drive.ts`) is its settings
 * (`StrikeSettings`) and its executor; what a strike is, its type of item, what it meets the target with,
 * the bodies and items with a record and its data. Its part is a strike's (`strikeSkill`).
 */
import type { Mechanism, Rulebook } from "../../../combat/rulebook.ts";
import { carriedIn } from "../../../core/bodies/items/carried.ts";
import { pairedSegment, SIDES, type Side } from "../../../core/bodies/bilateral.ts";
import { placeOf, type Place } from "../../../core/bodies/front.ts";
import { carriedAt, type BodySpec, type ItemType } from "../../../core/bodies/spec/body.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import { recoveryNetwork, type Network } from "../../../core/math/learning/recovery-network.ts";
import type { Body } from "../../../control/body.ts";
import { strikesWithOneOf } from "../../../parts/parts.ts";
import type { Executor, TargetResolver } from "../../framework/action.ts";
import { aimedPoint, type ExecutorPart } from "../../framework/executor-part.ts";
import { tunedNetwork, tunedSettings, type SkillRecord, type Untuned } from "../../framework/records.ts";
import type { Fits } from "../../framework/variations.ts";
import { handConfigurationRefusal } from "../../reach/hand.ts";
import { faceOf, type StrikingFace } from "./carried-face.ts";
import { handed, type Hands, type StrikingHand } from "./hands.ts";
import type { SteerLayout } from "./steer.ts";
import { strikeSkill, type StrikeConfig, type StrikeMaker, type StrikeSettings } from "./strike-skill.ts";

/**
 * **A carried strike's record for one body with one item**: its settings, whole, and where it was trained, the
 * network that steers it (its layout's inputs in, its outputs out, `recoveryNetwork`).
 */
export interface CarriedStrikeRecord<S> extends SkillRecord<S> {
  readonly network?: Network | null;
}

/** One item's of a body, by the hand it is thrown with (`placeOf`), those it has one for. */
type ByPlace<T> = Readonly<Partial<Record<Place, T>>>;

/**
 * **A carried strike's records**, by model, then by the item it is thrown with, as a loadout names it, and then by the hand that
 * throws it, the front or the back one. What is one hand's own in its settings is the right hand's: the left throws its mirror.
 */
export type CarriedStrikeRecords<S> = Readonly<Record<string, Readonly<Record<string, ByPlace<CarriedStrikeRecord<S>>>>>>;

/** The data keys whose records are a carried strike's of settings `S`: where a strike names its data, the compiler holds it to them. */
type RecordsKey<S> = { [D in DataKey]: DataOf[D] extends CarriedStrikeRecords<S> ? D : never }[DataKey];

/**
 * **The records `key` holds** (`dataOf`): a strike's of settings `S`, as `RecordsKey` held it where
 * the strike was written, which a generic key does not carry into `dataOf`'s type.
 */
const recordsOf = <S>(key: RecordsKey<S>): CarriedStrikeRecords<S> => dataOf(key) as CarriedStrikeRecords<S>;

/**
 * What a carried strike's executor is made of: the body, its guard, the actions it runs, where it aims, what each hand that
 * throws it strikes with, and how its steer is laid out where it has one.
 */
export interface CarriedStrikeMaking<S> {
  readonly body: Body;
  readonly guard: Pose;
  readonly rules: Rulebook;
  readonly actions: readonly string[];
  readonly resolve: TargetResolver;
  readonly hands: Hands<CarriedHand<S>>;
  readonly layout?: SteerLayout;
}

/** What a hand strikes with where that is an item: always a face of it. */
export type CarriedHand<S> = StrikingHand<S> & { readonly face: StrikingFace };

/**
 * **One variation of a carried strike**: the data its records are (`data`, by model), the bodies with one and
 * the items and hands each has one with (`tuned`), and how
 * its steer reads and pushes (`layout`), null where it has none.
 */
interface CarriedVariation<S> {
  readonly data: RecordsKey<S>;
  readonly tuned: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  readonly layout: SteerLayout | null;
}

/**
 * **A carried strike**: its kind, label and picture (`Part.icon`); the type of item it is struck with and what it meets the
 * target with (`Mechanism`); its variations by name (`CarriedVariation`); and its family's settings and executor and what the
 * family needs of a body beside a hand holding such an item (`fits`).
 */
interface CarriedStrike<K extends string, S> {
  readonly kind: K;
  readonly label: string;
  readonly icon: string;
  readonly weapon: ItemType;
  readonly mechanism: Mechanism;
  readonly variations: Readonly<Record<string, CarriedVariation<S>>>;
  readonly settings: StrikeSettings<S>;
  readonly fits: readonly Fits<StrikeConfig<K, S>>[];
  executor(making: CarriedStrikeMaking<S>): Executor;
}

/** The hands a carried strike is thrown with. */
const HANDS: readonly string[] = Object.freeze(SIDES.map((side) => pairedSegment("hand", side)));

/**
 * **`strike` as a part**: thrown by a hand holding an item of its type, with the face of it that
 * meets the target (`faceOf`), its settings its body's record with that item in that hand, front or back (`tunedSettings`), mirrored
 * for the left hand (`handed`). An item or a hand the body has no record with, it does not throw it with, and says so.
 * A research `tuning` sets settings over the record's, and then no network steers it but the one it names (`network`, an
 * actor not yet written): its trainer does, where it is `steered`.
 */
export function carriedStrikePart<K extends string, S>(strike: CarriedStrike<K, S>): ExecutorPart<StrikeConfig<K, S>> {
  const { weapon, mechanism, settings } = strike;
  /** The face `hand` of `spec` strikes with; null where it holds no item of the type. */
  const faceIn = (spec: BodySpec, hand: Side): StrikingFace | null =>
    carriedAt(spec, pairedSegment("hand", hand))?.item.type === weapon ? faceOf(spec, hand, mechanism) : null;
  const tunedIn = ({ tuned }: CarriedVariation<S>, spec: BodySpec, hand: Side): boolean =>
    tuned[spec.model]?.[carriedIn(spec, hand) ?? ""]?.includes(placeOf(spec, hand)) ?? false;
  /** Whether `hand` of `spec` throws `one`: it holds an item the body has a record with there, or a whole research tuning in its place. */
  const throwsWith = (one: CarriedVariation<S>, spec: BodySpec, { tuning }: StrikeConfig<K, S>, hand: Side): boolean =>
    faceIn(spec, hand) !== null && (tunedIn(one, spec, hand) || tuning !== undefined && settings.valid(tuning));
  const untuned = (one: CarriedVariation<S>): Untuned => (spec) => {
    if (one.tuned[spec.model] === undefined) return spec.model;
    const holding = SIDES.filter((hand) => faceIn(spec, hand) !== null);
    if (holding.length === 0 || holding.some((hand) => tunedIn(one, spec, hand))) return null;
    const hand = holding[0]!;
    const holdingIt = `${spec.model} with a ${carriedAt(spec, pairedSegment("hand", hand))!.item.name}`;
    return one.tuned[spec.model]![carriedIn(spec, hand) ?? ""] ? `${holdingIt} in the ${placeOf(spec, hand)} hand` : holdingIt;
  };
  const making = (one: CarriedVariation<S>): StrikeMaker<K, S> => ({ body, guard, rules, aim }, config, actions) => {
    const spec = body.built.spec;
    const records = recordsOf<S>(one.data)[spec.model];
    const hands: Partial<Record<Side, CarriedHand<S>>> = {};
    for (const hand of SIDES) {
      if (!throwsWith(one, spec, config, hand)) continue;
      const record = records?.[carriedIn(spec, hand) ?? ""]?.[placeOf(spec, hand)];
      const network = one.layout ? tunedNetwork(record, config) : null;
      hands[hand] = { settings: handed(tunedSettings(record, config), hand, settings.mirrored), face: faceIn(spec, hand)!,
        ...(network ? { policy: recoveryNetwork(network) } : {}) };
    }
    return strike.executor({ body, guard, rules, actions: actions.map((action) => action.name), resolve: aimedPoint(aim), hands,
      ...(one.layout ? { layout: one.layout } : {}) });
  };
  const variations = Object.values(strike.variations);
  return strikeSkill({
    kind: strike.kind,
    label: strike.label,
    icon: strike.icon,
    variations: Object.fromEntries(Object.entries(strike.variations).map(([name, one]) =>
      [name, { reads: [one.data], untuned: untuned(one), make: making(one) }])),
    settings,
    steered: variations.some((one) => one.layout !== null),
    fits: [
      (spec) => handConfigurationRefusal(spec, (spec.held ?? []).map((one) => one.segment), "grip"),
      strikesWithOneOf(...HANDS),
      ...strike.fits,
    ],
    effectors: HANDS,
    meets: mechanism,
    weapon,
    strikesWith(spec, config, effector) {
      const hand = SIDES.find((side) => pairedSegment("hand", side) === effector);
      if (!hand) return false;
      const named = config.variation === undefined ? undefined : strike.variations[config.variation];
      return (named ? [named] : variations).some((one) => throwsWith(one, spec, config, hand));
    },
  });
}
