/**
 * **A held strike as a part**: a hand's blow with what it holds, its settings its body's record of
 * its one variation, steered by the record's network where it has a steer. What a family of them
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
import { heldFace, heldFaces, type StrikingFace } from "./held-face.ts";
import type { SteerLayout } from "./steer.ts";
import { strikeSkill, type StrikeConfig, type StrikeMaker, type StrikeSettings } from "./strike-skill.ts";

/**
 * **A held strike's record for one body**: its settings, whole, and where it was trained, the
 * network that steers it (its layout's inputs in, its outputs out, `recoveryNetwork`).
 */
export interface HeldStrikeRecord<S> extends SkillRecord<S> {
  readonly network?: Network | null;
}

/** A held strike's records, by model. */
type Records<S> = Readonly<Record<string, HeldStrikeRecord<S>>>;

/** The data keys whose records are a held strike's of settings `S`: where a strike names its data, the compiler holds it to them. */
type RecordsKey<S> = { [D in DataKey]: DataOf[D] extends Records<S> ? D : never }[DataKey];

/**
 * **The records `key` holds** (`dataOf`): a strike's of settings `S`, as `RecordsKey` held it where
 * the strike was written, which a generic key does not carry into `dataOf`'s type.
 */
const recordsOf = <S>(key: RecordsKey<S>): Records<S> => dataOf(key) as Records<S>;

/**
 * What a held strike's executor is made of: the body, its guard, the actions it runs, its settings,
 * where it aims, the faces its hands strike with, and its steer where it has one.
 */
export interface HeldStrikeMaking<S> {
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
 * **A held strike**: its kind, label, picture (`Part.icon`) and stage; the item it is struck with and what it meets the
 * target with (`Mechanism`); its one variation and the data its records are (`data`, by model),
 * the bodies with a record (`bodies`); its family's settings and executor and what the family needs
 * of a body beside a hand holding the item (`fits`); and how its steer reads and pushes, null where
 * it has none.
 */
export interface HeldStrike<K extends string, S> {
  readonly kind: K;
  readonly label: string;
  readonly icon: string;
  readonly item: Carried;
  readonly mechanism: Mechanism;
  readonly variation: string;
  readonly data: RecordsKey<S>;
  readonly bodies: readonly string[];
  readonly settings: StrikeSettings<S>;
  readonly fits: readonly Fits<StrikeConfig<K, S>>[];
  readonly layout: SteerLayout | null;
  executor(making: HeldStrikeMaking<S>): Executor;
}

/**
 * **`strike` as a part**: thrown by a hand holding its item, with the face of it that meets the
 * target (`heldFace`), its settings its body's record (`tunedSettings`). A body with no record does
 * not throw it; a hand holding another item, or nothing, does not. A research `tuning` sets
 * settings over the record's, and then no network steers it but the one it names (`network`, an
 * actor not yet written): its trainer does, where it is `steered`.
 */
export function heldStrikePart<K extends string, S>(strike: HeldStrike<K, S>): ExecutorPart<StrikeConfig<K, S>> {
  const { item, mechanism } = strike;
  const make: StrikeMaker<K, S> = ({ body, guard, aim }, config, actions) => {
    const spec = body.built.spec;
    const records = recordsOf<S>(strike.data);
    const network = strike.layout ? tunedNetwork(records[spec.model], config) : null;
    return strike.executor({
      body, guard, actions: actions.map((action) => action.name), settings: tunedSettings(records, spec, config), resolve: aimedPoint(aim),
      faces: heldFaces(spec, item, mechanism),
      ...(strike.layout ? { layout: strike.layout } : {}),
      ...(network ? { policy: recoveryNetwork(network) } : {}),
    });
  };
  return strikeSkill({
    kind: strike.kind,
    label: strike.label,
    icon: strike.icon,
    variations: { [strike.variation]: { reads: [strike.data], bodies: deepFreeze(strike.bodies), make } },
    settings: strike.settings,
    steered: strike.layout !== null,
    fits: [
      (spec) => handConfigurationRefusal(spec, (spec.held ?? []).map((one) => one.segment), "grip"),
      strikesWithOneOf("hand.left", "hand.right"),
      ...strike.fits,
    ],
    effectors: ["hand.left", "hand.right"],
    meets: mechanism,
    strikesWith: (spec, _config, effector) => heldFace(spec, effector, item, mechanism) !== null,
  });
}
