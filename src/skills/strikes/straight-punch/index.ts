import { carriedAt } from "../../../core/bodies/spec/body.ts";
import { recoveryNetwork } from "../../../core/math/learning/recovery-network.ts";
import { dataAsset } from "../../../core/data/asset.ts";
import { dataOf } from "../../../core/data/store.ts";
import { deepFreeze } from "../../../core/state.ts";
import { optionalChoice } from "../../../parts/fields.ts";
import { strikesWithOneOf, fitsWhen } from "../../../parts/parts.ts";
import { aimedPoint, type ExecutorMaking } from "../../framework/executor-part.ts";
import type { ActionConfig } from "../../config.ts";
import { mirrorDrive, STRAIGHT_DRIVE_KEYS,
  timedChannelFault, straightDriveExecutor, straightDriveFits, validStraightDrive, validStraightDrivePart,
  type StraightDrive, type StraightDriveOptions } from "../shared/straight-drive.ts";
import { checkedLayout, type SteerLayout } from "../shared/steer.ts";
import { handed } from "../shared/hands.ts";
import type { Side } from "../../../core/bodies/bilateral.ts";
import { strike, type StrikeThrow } from "../shared/strike.ts";
import { strikeSkill, type StrikeConfig, type StrikeMaker } from "../shared/strike-skill.ts";
import movingLayoutFile from "../../../../assets/skills/strikes/straight-punch/moving.layout.json" with { type: "json" };
import { handConfigurationRefusal } from "../../reach/hand.ts";
import { steeredRecords, tunedNetwork, tunedOn, tunedSettings } from "../../framework/records.ts";
import { HEAD_BODIES, MOVING_BODIES, type PunchRecordKey } from "./records.ts";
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
  /** From where it may begin (`WINDOWS`); absent, from its record's window. */
  readonly from?: keyof typeof WINDOWS;
  /** What ends a blow no touch has ended (`ENDS`); absent, its record's longest time. */
  readonly ends?: keyof typeof ENDS;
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
 * **From where it may begin in its record's window's place**: from close in too, a target half an arm away and well to a side of
 * the way the body faces, its far edge where it was. Of the seconds a Warrior stood within a metre with no strike on
 * offer, half had a punch refused as too near, and punches begun nearest gave the most. `meeting` is that and wherever the two
 * bodies, going on as they do, bring the target within it by the blow. Of 23,551 punches of a Warrior's in 495 bouts, a head
 * punch begun 1.02 to 1.14 m apart brought 2.1% of a life more than it cost where they closed over 0.4 m/s, for 0.6 standing.
 */
const CLOSE = { closer: .2, aside: .3, facing: .7 };
const WINDOWS = deepFreeze({ close: CLOSE, meeting: { ...CLOSE, meets: .25 } });

/**
 * **What ends a blow no touch has ended, in its longest time's place**: its fist, once fast, slower than this out along
 * its line, m/s (`StraightDrive.spent`): at the end of its reach, or stopped by a guard. Driven on to the time, a Warrior's
 * head punch was followed by a fall within a second three times as often as one that ended sooner, whatever it met.
 */
const ENDS = deepFreeze({ slowed: { spent: 1.5 } });

/** How a variation throws the punch its record has (`Throw`), and the layout its network steers by. */
type How = Pick<StraightDriveOptions, "throws" | "layout">;

/**
 * A straight punch on `making`'s body: the straight drive with its fist, as the body's record of
 * `key` has it (its variation's, `dataOf`), thrown as `how` says (`How`).
 */
function punch(key: PunchRecordKey, { body, guard, aim }: ExecutorMaking, config: Config, actions: readonly ActionConfig[], how: How) {
  const record = dataOf(key)[body.built.spec.model];
  const settings = {
    ...tunedSettings(record, config),
    ...config.throws === undefined ? {} : TRIGGERS[config.throws],
    ...config.from === undefined ? {} : WINDOWS[config.from],
    ...config.ends === undefined ? {} : ENDS[config.ends],
  };
  const network = tunedNetwork(record, config);
  const steer = network ? { policy: recoveryNetwork(network) } : {};
  const striking = (hand: Side) => ({ settings: handed(settings, hand, mirrorDrive), ...steer });
  return straightDriveExecutor(body, guard, actions.map(a => a.name), { left: striking("left"), right: striking("right") }, aimedPoint(aim),
    { label: "straight punch", ...how });
}

/**
 * A variation of the straight punch: the punch as the record of `key` has it on each of `bodies`
 * (`Recorded`), thrown as `how` says (`How`).
 */
const variation = (key: PunchRecordKey, bodies: readonly string[], how: How): RecordedVariation<Maker> =>
  ({ reads: [key], untuned: tunedOn(bodies), make: (making, config, actions) => punch(key, making, config, actions, how) });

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
const PUNCH_PART = strikeSkill({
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
    optionalChoice<Config, "from">("from", "Begins", "From its tuned distance", () => [
      ["close", "From close in too"],
      ["meeting", "As the foe comes within reach too"],
    ]),
    optionalChoice<Config, "ends">("ends", "Stops driving", "By the clock", () => [
      ["slowed", "Once its fist has slowed"],
    ]),
  ],
  settings: { keys: STRAIGHT_DRIVE_KEYS, validPart: validStraightDrivePart, valid: validStraightDrive, channelFault: timedChannelFault,
    mirrored: mirrorDrive },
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

/** How either punch is thrown: at the part of the foe a blow tells most on, its throw timed to meet him and ended once the hand slows. */
const THROWN = { limbs: "either-hand", regions: [{ kind: "mark", mark: "any" }], aim: { kind: "telling" } } as const;
const TIMING = { from: "meeting", ends: "slowed" } as const satisfies StrikeThrow<Config>["runs"];

/**
 * **The straight punch**, thrown on the move, and at the head by the variation trained there, which only a body having it is offered.
 */
export const STRAIGHT_PUNCH = strike({
  part: PUNCH_PART,
  data: {
    "straight-punch/moving": steeredRecords(
      () => dataAsset(new URL("../../../../assets/skills/strikes/straight-punch/moving.json", import.meta.url)),
      () => dataAsset(new URL("../../../../assets/skills/strikes/straight-punch/moving.bin", import.meta.url))),
    "straight-punch/head": steeredRecords(
      () => dataAsset(new URL("../../../../assets/skills/strikes/straight-punch/head.json", import.meta.url)),
      () => dataAsset(new URL("../../../../assets/skills/strikes/straight-punch/head.bin", import.meta.url))),
  },
  whole: validStraightDrive,
  throws: {
    "straight-punch": {
      label: "Straight punch", runs: TIMING, ...THROWN, drill: { cell: "punch", rungs: ["still", "walk"], hit: "fist" }, opponent: "punch",
    },
    "head-punch": { label: "Head punch", runs: { variation: "head", ...TIMING }, ...THROWN },
  },
});

declare module "../../config.ts" {
  interface ExecutorConfigs {
    readonly "straight-punch": Config;
  }
}
