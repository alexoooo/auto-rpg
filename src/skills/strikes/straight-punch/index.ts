import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { recoveryNetwork } from "../../../core/math/learning/recovery-network.ts";
import { dataOf } from "../../../core/data/store.ts";
import { deepFreeze } from "../../../core/state.ts";
import { number, optionalChoice } from "../../../parts/fields.ts";
import { strikesWithOneOf, fitsWhen } from "../../../parts/parts.ts";
import { aimedPoint, type ExecutorMaking } from "../../framework/executor-part.ts";
import type { ActionConfig } from "../../config.ts";
import { STRAIGHT_DRIVE_KEYS, timedChannelFault, straightDriveExecutor, straightDriveFits, validStraightDrive, validStraightDrivePart,
  type StraightDrive, type StraightDriveOptions } from "../shared/straight-drive.ts";
import { checkedLayout, type SteerLayout } from "../shared/steer.ts";
import { strikeSkill, type StrikeConfig, type StrikeMaker } from "../shared/strike-skill.ts";
import movingLayoutFile from "../../../../assets/skills/strikes/straight-punch/moving.layout.json" with { type: "json" };
import { handConfigurationRefusal } from "../../reach/hand.ts";
import { tunedNetwork, tunedSettings } from "../../framework/records.ts";
import { HEAD_BODIES, MOVING_BODIES, type PunchRecordKey } from "./data/records.ts";
import { MOVING_THROW } from "./moving/stroke.ts";
import type { RecordedVariation, Variations } from "../../framework/variations.ts";

/**
 * How `moving`'s steer reads and steers its stroke: the speeds it drives the trunk and the arm
 * toward (`assets/skills/strikes/straight-punch/moving.layout.json`).
 */
export const MOVING_LAYOUT: SteerLayout = deepFreeze(checkedLayout(movingLayoutFile as SteerLayout));

/**
 * **The straight punch** (`straightDriveExecutor`): the arm driven flat out at a lined-up contact
 * pose, the fist its striking point, as its body's record has it (`PunchRecord`): its settings,
 * steered by its network where it has one. A body with no record does not throw it. A research
 * `tuning`, which a link does not carry, sets settings over the record's (a search's or a
 * trainer's subject: all of them where the body has none), and then no network steers it but the
 * one it names (`network`, an actor not yet written): its trainer does, where it is `steered`.
 */
interface Config extends StrikeConfig<"straight-punch", StraightDrive> {
  /** What throws its arm (`TRIGGERS`); absent, its stroke's clock. */
  readonly throws?: keyof typeof TRIGGERS;
  /** What of its trunk it waits for to begin (`BEGINNINGS`); absent, it begins however its trunk is turned. */
  readonly begins?: keyof typeof BEGINNINGS;
  /** How far its window's far edge (`StraightDrive.band`) is moved out from its record's, m, nearer where under 0; absent, not at all. */
  readonly farther?: number;
  /** What bounds its window's far edge (`BOUNDS`); absent, the edge moves out with whatever of the foe stands before the target. */
  readonly bounds?: keyof typeof BOUNDS;
}

/** What the punch's part makes of one of its variations: its executor's maker. */
type Maker = StrikeMaker<"straight-punch", StraightDrive, Config>;

/**
 * **What may throw the arm in the clock's place**, the settings of its stroke: its trunk within so
 * many rad of its stop and at rest there (`StraightDrive.turned`), the turn done however the body
 * stood at the fire. A chest still facing the other way after the other hand's punch is not at its
 * stop when the clock throws; a fresh one is.
 */
const TRIGGERS = deepFreeze({ turned: { turned: 0.05 } });

/**
 * **What a punch may wait for to begin**, the settings of its readiness: its trunk turned against it
 * by no more than so many rad (`StraightDrive.against`), as the other hand's punch leaves it. The
 * clock then throws the arm from a shoulder still back: over 2,459 punches so begun the foe came
 * out 0.8% of a life ahead, over 15,904 others the puncher 0.9%, however far the trunk was turned.
 */
const BEGINNINGS = deepFreeze({ unwound: { against: 0.2 } });

/**
 * **What may bound a punch's window**, the settings of its readiness: its own reach
 * (`StraightDrive.within`). Where a foe leans away its head is behind its limbs, and a window that
 * clears them ends past the arm: 80% of the head punches begun with the most of the foe before its
 * head had over 0.85 m to go, for 9% of those with the least.
 */
const BOUNDS = deepFreeze({ reach: { within: true } });

/** How a variation throws the punch its record has (`Throw`), and the layout its network steers by. */
type How = Pick<StraightDriveOptions, "throws" | "layout">;

/**
 * A straight punch on `making`'s body: the straight drive with its fist, as the body's record of
 * `key` has it (its variation's, `dataOf`), thrown as `how` says (`How`).
 */
function punch(key: PunchRecordKey, { body, guard, aim }: ExecutorMaking, config: Config, actions: readonly ActionConfig[], how: How) {
  const records = dataOf(key);
  const tuned = tunedSettings(records, body.built.spec, config);
  const settings = {
    ...tuned,
    ...config.throws === undefined ? {} : TRIGGERS[config.throws],
    ...config.begins === undefined ? {} : BEGINNINGS[config.begins],
    band: tuned.band + (config.farther ?? 0),
    ...config.bounds === undefined ? {} : BOUNDS[config.bounds],
  };
  const network = tunedNetwork(records[body.built.spec.model], config);
  return straightDriveExecutor(body, guard, actions.map(a => a.name), settings, aimedPoint(aim),
    { label: "straight punch", ...how, ...(network ? { policy: recoveryNetwork(network) } : {}) });
}

/**
 * A variation of the straight punch: the punch as the record of `key` has it on each of `bodies`
 * (`Recorded`), thrown as `how` says (`How`).
 */
const variation = (key: PunchRecordKey, bodies: readonly string[], how: How): RecordedVariation<Maker> =>
  ({ reads: [key], bodies, make: (making, config, actions) => punch(key, making, config, actions, how) });

/**
 * The straight punch's variations, each by its own record: on the move (`MOVING_THROW`), thrown by
 * the arm and the trunk with a stroke of its own on legs it leaves to a walk; and at the head
 * (`head`), the same stroke by a record of its own, its arm let rise to a standing foe's head.
 */
const VARIATIONS: Variations<RecordedVariation<Maker>> = {
  moving: variation("straight-punch/moving", MOVING_BODIES, { throws: MOVING_THROW, layout: MOVING_LAYOUT }),
  head: variation("straight-punch/head", HEAD_BODIES, { throws: MOVING_THROW, layout: MOVING_LAYOUT }),
};

/**
 * **The straight punch as a part** (`strikeSkill`): what is the punch's own. It needs both arms
 * on the upper trunk, each hand a fist; its settings are its body's record of its variation, its
 * variation its character's.
 */
export const PUNCH_PART = strikeSkill({
  kind: "straight-punch",
  label: "Straight punch",
  // A fist, knuckles up, the thumb across it.
  icon: "M5 9.5a1.75 1.75 0 0 1 3.5 0V8a1.75 1.75 0 0 1 3.5 0a1.75 1.75 0 0 1 3.5 0V9.5a1.75 1.75 0 0 1 3.5 0V16"
    + "a4.5 4.5 0 0 1-4.5 4.5H9.5A4.5 4.5 0 0 1 5 16ZM8.2 10h.6v3.2h-.6ZM11.7 9h.6v4.2h-.6ZM15.2 10h.6v3.2h-.6Z"
    + "M5 14.4h9.5a1.2 1.2 0 0 1 0 2.4H5v-.7h9.4a.5.5 0 0 0 0-1H5Z",
  variations: VARIATIONS,
  fields: [
    optionalChoice<Config, "throws">("throws", "Throws its arm", "By the clock", () => [
      ["turned", "Once its trunk has turned"],
    ]),
    optionalChoice<Config, "begins">("begins", "Begins", "However its trunk is turned", () => [
      ["unwound", "Once its trunk is not turned against it"],
    ]),
    optionalChoice<Config, "bounds">("bounds", "Its window's far edge", "Moves out with the foe's limbs", () => [
      ["reach", "Stays within its reach"],
    ]),
    number<Config, "farther">("farther", "Its window's far edge moved out by", { least: -.1, most: .2, step: .05, unit: "m", preset: 0 }),
  ],
  settings: { keys: STRAIGHT_DRIVE_KEYS, validPart: validStraightDrivePart, valid: validStraightDrive, channelFault: timedChannelFault },
  steered: true,
  fits: [
    strikesWithOneOf("hand.left", "hand.right"),
    fitsWhen(straightDriveFits, "needs both arms on the upper trunk, each with a fist, and a thoracic joint"),
    (spec) => handConfigurationRefusal(spec, ["hand.left", "hand.right"], "fist"),
  ],
  effectors: ["hand.left", "hand.right"],
  // A fist is blunt, which is what the rules read a blow as where its executor says nothing.
  meets: "blunt",
  // A punch is thrown by a hand that holds nothing: one holding an item would drive the item's end along the punch's line.
  strikesWith: (spec, _config, effector) => carriedAt(spec, effector) === undefined,
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "straight-punch": Config;
  }
}
