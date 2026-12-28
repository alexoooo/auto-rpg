/**
 * **A carried strike as a part**: a hand's blow with what it carries, its settings its body's record of
 * its variation, steered by the record's network where it has a steer. What a family of them
 * shares (the swings', `swing.ts`; the drives', `straight-drive.ts`) is its settings
 * (`StrikeSettings`) and its executor; what a strike is, its item, what it meets the target with,
 * the bodies with a record and its data. Its part is a strike's (`strikeSkill`).
 */
import type { Mechanism } from "../../../combat/rulebook.ts";
import type { Carried } from "../../../core/bodies/items/carried.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import type { Pose } from "../../../core/bodies/spec/pose.ts";
import { dataOf, type DataKey, type DataOf } from "../../../core/data/store.ts";
import { recoveryNetwork, type Network } from "../../../core/math/learning/recovery-network.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Body } from "../../../control/body.ts";
import { strikesWithOneOf } from "../../../parts/parts.ts";
import type { Executor, TargetResolver } from "../../framework/action.ts";
import { aimedPoint, type ExecutorPart } from "../../framework/executor-part.ts";
import { tunedNetwork, tunedSettings, type SkillRecord } from "../../framework/records.ts";
import type { Fits } from "../../framework/variations.ts";
import { handConfigurationRefusal } from "../../reach/hand.ts";
import { carriedFace, carriedFaces, type StrikingFace } from "./carried-face.ts";
import type { SteerLayout } from "./steer.ts";
import { strikeSkill, type StrikeConfig, type StrikeMaker, type StrikeSettings } from "./strike-skill.ts";

/**
 * **A carried strike's record for one body**: its settings, whole, and where it was trained, the
 * network that steers it (its layout's inputs in, its outputs out, `recoveryNetwork`).
 */
export interface CarriedStrikeRecord<S> extends SkillRecord<S> {
  readonly network?: Network | null;
}

/** **A carried strike's records**, by model. */
export type CarriedStrikeRecords<S> = Readonly<Record<string, CarriedStrikeRecord<S>>>;

/** The data keys whose records are a carried strike's of settings `S`: where a strike names its data, the compiler holds it to them. */
type RecordsKey<S> = { [D in DataKey]: DataOf[D] extends CarriedStrikeRecords<S> ? D : never }[DataKey];

/**
 * **The records `key` holds** (`dataOf`): a strike's of settings `S`, as `RecordsKey` held it where
 * the strike was written, which a generic key does not carry into `dataOf`'s type.
 */
const recordsOf = <S>(key: RecordsKey<S>): CarriedStrikeRecords<S> => dataOf(key) as CarriedStrikeRecords<S>;

/**
 * What a carried strike's executor is made of: the body, its guard, the actions it runs, its settings,
 * where it aims, the faces its hands strike with, and its steer where it has one.
 */
export interface CarriedStrikeMaking<S> {
  readonly body: Body;
  readonly guard: Pose;
  readonly actions: readonly string[];
  readonly settings: S;
  readonly resolve: TargetResolver;
  readonly faces: Partial<Record<Side, StrikingFace>>;
  readonly layout?: SteerLayout;
  readonly policy?: (observation: readonly number[]) => number[];
}

/**
 * **One variation of a carried strike**: the data its records are (`data`, by model), the bodies with one (`bodies`), and how
 * its steer reads and pushes (`layout`), null where it has none.
 */
interface CarriedVariation<S> {
  readonly data: RecordsKey<S>;
  readonly bodies: readonly string[];
  readonly layout: SteerLayout | null;
}

/**
 * **A carried strike**: its kind, label and picture (`Part.icon`); the item it is struck with and what it meets the
 * target with (`Mechanism`); its variations by name (`CarriedVariation`); and its family's settings and executor and what the
 * family needs of a body beside a hand holding the item (`fits`).
 */
interface CarriedStrike<K extends string, S> {
  readonly kind: K;
  readonly label: string;
  readonly icon: string;
  readonly item: Carried;
  readonly mechanism: Mechanism;
  readonly variations: Readonly<Record<string, CarriedVariation<S>>>;
  readonly settings: StrikeSettings<S>;
  readonly fits: readonly Fits<StrikeConfig<K, S>>[];
  executor(making: CarriedStrikeMaking<S>): Executor;
}

/**
 * **`strike` as a part**: thrown by a hand holding its item, with the face of it that meets the
 * target (`carriedFace`), its settings its body's record (`tunedSettings`). A body with no record does
 * not throw it; a hand holding another item, or nothing, does not. A research `tuning` sets
 * settings over the record's, and then no network steers it but the one it names (`network`, an
 * actor not yet written): its trainer does, where it is `steered`.
 */
export function carriedStrikePart<K extends string, S>(strike: CarriedStrike<K, S>): ExecutorPart<StrikeConfig<K, S>> {
  const { item, mechanism } = strike;
  const making = ({ data, layout }: CarriedVariation<S>): StrikeMaker<K, S> => ({ body, guard, aim }, config, actions) => {
    const spec = body.built.spec;
    const records = recordsOf<S>(data);
    const network = layout ? tunedNetwork(records[spec.model], config) : null;
    return strike.executor({
      body, guard, actions: actions.map((action) => action.name), settings: tunedSettings(records, spec, config), resolve: aimedPoint(aim),
      faces: carriedFaces(spec, item, mechanism),
      ...(layout ? { layout } : {}),
      ...(network ? { policy: recoveryNetwork(network) } : {}),
    });
  };
  return strikeSkill({
    kind: strike.kind,
    label: strike.label,
    icon: strike.icon,
    variations: Object.fromEntries(Object.entries(strike.variations).map(([name, one]) =>
      [name, { reads: [one.data], bodies: deepFreeze(one.bodies), make: making(one) }])),
    settings: strike.settings,
    steered: Object.values(strike.variations).some((one) => one.layout !== null),
    fits: [
      (spec) => handConfigurationRefusal(spec, (spec.held ?? []).map((one) => one.segment), "grip"),
      strikesWithOneOf("hand.left", "hand.right"),
      ...strike.fits,
    ],
    effectors: ["hand.left", "hand.right"],
    meets: mechanism,
    strikesWith: (spec, _config, effector) => carriedFace(spec, effector, item, mechanism) !== null,
  });
}
