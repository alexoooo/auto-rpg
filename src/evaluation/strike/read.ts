/**
 * **How the Strike drill reads a trial**: the striker's one action from its request to its end, and
 * each touch of the asked limb on the target, its physical reading reported beside the person's reference
 * (`BAR`), which does not decide whether the action lands. Every rung reads its trials so.
 */
import { carriedAt } from "../../core/bodies/spec/body.ts";
import type { BuiltBody, BuiltSegment } from "../../core/bodies/build/build-body.ts";
import type { ReadJoint } from "../../core/bodies/read-body.ts";
import { pointOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { Vec3 } from "../../core/quantity.ts";
import { rigidPoints } from "../../core/bodies/build/rigid.ts";
import { jointAngles } from "../../core/bodies/build/joint-state.ts";
import { regionSegments } from "../../skills/framework/action-aim.ts";
import type { DrillPhase, DrillStatus } from "../scripts/drill.ts";
import { sensedPhase } from "../../skills/perception/threat.ts";
import { centreReading } from "../../control/observation.ts";
import { aimOf } from "../../skills/reach/hand.ts";
import { effectorAim } from "../../control/effectors.ts";
import { sensedPosture } from "../../skills/perception/threat.ts";
import { ownCarriage, sensedCarriage } from "../../skills/perception/carriage-numbers.ts";
import { acos, cos } from "../../core/math/real.ts";
import { covers, skillOf } from "../../skills/framework/menu.ts";
import type { ActionStatus, Region } from "../../skills/framework/action.ts";
import type { Skills } from "../../skills/framework/skills.ts";
import { faceOf } from "../../skills/strikes/shared/carried-face.ts";
import type { Mechanism } from "../../combat/rulebook.ts";
import type { FightMember } from "../../game/arena/fight.ts";
import type { BuiltBout } from "../bout.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { BodyView } from "../../control/body.ts";
import { modelSpec } from "../../core/bodies/models.ts";
import { startVelocity } from "../../skills/framework/profile/numbers.ts";
import { type Carriages } from "../../skills/framework/profile/profile.ts";
import { placeInWindow, windowHeight } from "../../skills/intent/action-window.ts";
import type { Reader } from "../evaluation.ts";
import { type Side, SIDES } from "../../core/bodies/bilateral.ts";
import { swingMotion, type SwingMotion, type SwingWatch } from "./motion.ts";
import { OverheadWatch, type Overhead, type OverheadBar } from "./overhead.ts";

export type Mark = Extract<Region, { kind: "mark" }>["mark"];

/**
 * A landed blow takes at least this much life, HP: half a solid punch (a hit point is 100 J of blunt
 * blow, `Rulebook.unit`), a twelfth of a Warrior's: a graze is not a landed punch.
 */
export const LANDED = .5;

/** Where the sensing body stands, for `sensedPhase`: written each call, read within it. */
const SENSING = new Vector3();

/**
 * **A body sensing its foe** (`sensedFoe`): its spec, what it senses now, its head's centre, its
 * view where it has one, where it stands (`at`) and how it goes over the ground (`going`), m/s.
 */
interface Sensing {
  readonly spec: BodySpec;
  readonly senses: BodyView["senses"];
  readonly head: Vector3;
  readonly view: Pick<BodyView, "segments" | "legs"> | null;
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly going: { readonly x: number; readonly z: number };
}

/**
 * **The foe `foe` as `body` senses it now**: its phase (`sensedPhase`); and, where it is sensed,
 * its posture (`sensedPosture`), how far apart the two are, the body's velocity against the foe's
 * sensed one along the line between them and across it (`startVelocity`), and how each stands
 * (`ownCarriage` where the body has a view, `sensedCarriage`; absent where neither is read). Its `at`
 * null where the foe is not sensed.
 */
export function sensedFoe(body: Sensing, foe: string): { readonly phase: string; readonly at: StrikeReading["foeAt"] } {
  const { spec, senses, head, view, at, going: own } = body;
  const phase = sensedPhase({ senses, head, legs: { centre: SENSING.set(at.x, at.y, at.z) } }, foe);
  const other = senses.others.find((one) => one.id === foe);
  if (!other) return { phase, at: null };
  const dx = other.centre.x - at.x;
  const dz = other.centre.z - at.z;
  const mine = view ? ownCarriage(spec, view, other.centre) : null;
  const theirs = sensedCarriage(other, at);
  const carriages = mine || theirs ? { ...(mine ? { own: mine } : {}), ...(theirs ? { target: theirs } : {}) } : null;
  return {
    phase,
    at: {
      posture: sensedPosture(other),
      apart: Math.sqrt(dx * dx + dz * dz),
      velocity: startVelocity({ x: dx, z: dz }, { x: own.x - other.velocity.x, z: own.z - other.velocity.z }),
      ...(carriages ? { carriages } : {}),
    },
  };
}

/** The segment `steps` joints above `segment` in `spec`'s tree: a hand's forearm at 1, its upper arm at 2. */
function limbAbove(spec: BodySpec, segment: string, steps: number): string | undefined {
  let at: string | undefined = segment;
  for (let k = 0; k < steps && at !== undefined; k++) at = spec.joints.find((joint) => joint.child === at)?.parent;
  return at;
}
export type Hand = Side;

/**
 * The limb a trial strikes with: a hand, read against the bar's fist or held blow; a foot, read
 * against a person's stomp (`Bar.foot`); or another of the body's effectors by its segment (a rat's
 * `head`, whose jaw bites), which no bar of a person's reads.
 */
export type Limb = { readonly hand: Hand } | { readonly foot: Hand } | { readonly effector: string };

/** The hand `limb` names; null for a foot or another effector. */
export const handOf = (limb: Limb): Hand | null => "hand" in limb ? limb.hand : null;

/** The effector's segment `limb` names: `hand.right`, `foot.left`, `head`. */
export const effectorOf = (limb: Limb): string => {
  if ("hand" in limb) return `hand.${limb.hand}`;
  if ("foot" in limb) return `foot.${limb.foot}`;
  return limb.effector;
};

/** What a blow is judged by (`BAR`, `barOf`). */
type Bar = {
  /** A fist's speed over its last `run` m, m/s, and the effective mass it meets with, kg, by hand. */
  readonly speed: { readonly right: number; readonly left: number };
  readonly mass: { readonly right: number; readonly left: number };
  readonly run: number;
  readonly cone: number;
  readonly within: number;
  readonly along: number;
  readonly bend: number;
  readonly lean: number;
  /** A carried item's blow: its energy, J; a point's, its closing speed at the contact, m/s. */
  readonly held: { readonly energy: number; readonly point: number };
  /** A foot's blow: the foot's speed into the contact over its last `run` m, m/s. */
  readonly foot: number;
  /** An overhead blow's, a club's blow at the head (`Overhead`). */
  readonly overhead: OverheadBar;
};

/**
 * **The human reference beside a blow**, the untrained adult man's fist less one SD (Adamec et al. 2021,
 * Table 3, male, fist; [human strike reference](../../../docs/reference/human-strike-reference.md#1-punches-straight-jabcross-hook)):
 * its speed over its last `run` m before contact, m/s, and the effective mass it meets on its own
 * side, kg, by hand: the right is the guard's rear hand (dominant 8.0 ± 1.2 m/s, 2.93 ± 0.81 kg),
 * the left its lead (non-dominant 6.2 ± 0.9 m/s, 3.27 ± 0.93 kg). Its last `run` m come in within
 * `cone` degrees of the surface's normal, as the punch competency's straight blow does, and it
 * meets the target within `within` s of the action's start, an engineering bound.
 *
 * And it is a punch: its last
 * `run` m come out more along the arm than across it, within `along` degrees of the line from the
 * striking shoulder to the strike point at contact (a thrust runs along that line, a swing across
 * it; an elbow near straight opens mostly across it, so a person's punch is not held nearer); the
 * elbow is within `bend` degrees of straight (its range's end) at contact; and the chest is within
 * `lean` degrees of upright then.
 *
 * A blow from a hand holding an item is judged by `held` alone: its `energy`, J, the rules' energy
 * of the blow on the Warrior (on another body, its pair's share, `pairShare`), at least the
 * untrained adult's blow with a crutch less one SD (Frantz, Sprenger & Jackowski 2026, 75.5 ± 10.7
 * J, the household implement nearest a club swung one-handed; [human strike
 * reference](../../../docs/reference/human-strike-reference.md#2-one-handed-stickclubbaton-and-bats-as-a-two-handed-ceiling));
 * a point's blow by its `point` instead, its closing speed into the contact, m/s: the fencers'
 * underarm thrust less one SD (Horsfall 1999, men 6.0 ± 1.4 m/s; [section
 * 3a](../../../docs/reference/human-strike-reference.md#3a-one-handed-thrust-a-persons-stab)); and
 * met with what its action strikes with, as the rules read the contact (`ExecutorPart.meets`: the
 * club blunt, the sword's thrust with its point). Its time is reported, not tested: the fist's
 * `within` is engineering.
 *
 * A club's blow at the head, an overhead blow, is judged by `overhead` instead (`Overhead`): its energy, a
 * full-strength blow's, 86.3 J, set at 90% of the strongest overhead blow meeting the form below that a
 * search of the Warrior found (95.9 J), above the crutch blow's mean, a full blow rather than less
 * one SD (Frantz, Sprenger & Jackowski 2026, 75.5 J; the same
 * [section 2](../../../docs/reference/human-strike-reference.md#2-one-handed-stickclubbaton-and-bats-as-a-two-handed-ceiling));
 * and its form: in the chamber the club hand over the crown and the swell 0.25 m over the point it
 * strikes; one stroke sweeping 45 to 150 degrees with no reversal past 10; coming in at least 45
 * degrees below horizontal; the elbow within `bend` of straight. The form's numbers are set so the
 * blow is an overhead one rather than a swing.
 *
 * A foot's blow is judged by `foot` alone: its foot's speed into the contact, the stamps
 * on a dummy in a simulated ruck less one SD (Oudshoorn et al. 2018, 4.3 m/s, 2.1 to 6.3 over 12
 * people, the SD derived from the range; [human strike reference](../../../docs/reference/human-strike-reference.md#3b-stomp)).
 */
export const BAR: Bar = Object.freeze({
  speed: Object.freeze({ right: 6.8, left: 5.3 }),
  mass: Object.freeze({ right: 2.12, left: 2.34 }),
  run: .1, cone: 20, within: .5, along: 45, bend: 30, lean: 30,
  held: Object.freeze({ energy: 64.8, point: 4.6 }),
  foot: 3,
  overhead: Object.freeze({ energy: 86.3, hand: 0, rise: .25, sweep: Object.freeze([45, 150] as const), reversal: 10, descent: 45 }),
});

/** m M / (m + M), and m where M is `Infinity`: the mass a contact's energy goes with (`impactEnergy`). */
const reduced = (m: number, big: number): number => Number.isFinite(big) ? m * big / (m + big) : m;

/**
 * **A held blow's energy bar on a target of `target`**, a share of `Bar.held.energy`, which is set
 * for the Warrior struck: a blow gives up its energy with the reduced mass of the pair it meets
 * (`impactEnergy`), so the same blow on a lighter body gives up less. The share is the pair's
 * reduced mass, the striker's `kg` against the `struck` mass the contact met, over the pair's on
 * the Warrior, whose mass met there is the struck mass scaled by the two bodies' masses, as
 * `barOf` scales a fist's mass by its striker's. A Warrior struck reads the bar itself.
 */
function pairShare(kg: number, struck: number, target: BodySpec): number {
  const onWarrior = struck * BAR_BODY.mass.value / target.mass.value;
  return reduced(kg, struck) / reduced(kg, onWarrior);
}

/** A body's strength: its muscles' peak isometric torques, both ways about every joint's every axis, summed, N m. */
function strengthOf(spec: BodySpec): number {
  let sum = 0;
  for (const joint of spec.joints) {
    for (const dof of joint.dofs) {
      if (dof.muscle) sum += dof.muscle.peakPositive.value + dof.muscle.peakNegative.value;
    }
  }
  return sum;
}

/** The body `BAR` is set for: the Warrior at the default attributes. */
const BAR_BODY = modelSpec("man");
const BARS = new WeakMap<BodySpec, Bar>();

/**
 * **The bar for a striker of `spec`**: `BAR`, the Warrior's, scaled by the striker's strength and
 * mass against his. The energy a body puts into a blow is its muscles' work, so it scales with
 * their strength (`strengthOf`, the ratio `s`); the mass a blow meets with scales with the body's
 * (`m`); a speed is then the one that carries that energy in that mass, `sqrt(s / m)`. So a held
 * item's energy is scaled by `s`, a fist's mass by `m` and its speed and a foot's by `sqrt(s / m)`; the form's
 * angles and time are not. The Warrior's is `BAR` itself. Checked against the one sex difference
 * the sources measure at a fixed implement: women swing a 1 kg rod one-handed at 0.72 of men's tip
 * speed, 0.52 of the energy (Muggenthaler et al. 2018,
 * [human strike
 * reference](../../../docs/reference/human-strike-reference.md#2-one-handed-stickclubbaton-and-bats-as-a-two-handed-ceiling)),
 * where the Rogue's `s` is 0.52.
 */
function barOf(spec: BodySpec): Bar {
  const known = BARS.get(spec);
  if (known) return known;
  const strength = strengthOf(spec) / strengthOf(BAR_BODY);
  const mass = spec.mass.value / BAR_BODY.mass.value;
  const speed = Math.sqrt(strength / mass);
  const bar: Bar = strength === 1 && mass === 1 ? BAR : Object.freeze({ ...BAR,
    speed: Object.freeze({ right: BAR.speed.right * speed, left: BAR.speed.left * speed }),
    mass: Object.freeze({ right: BAR.mass.right * mass, left: BAR.mass.left * mass }),
    held: Object.freeze({ energy: BAR.held.energy * strength, point: BAR.held.point * speed }), foot: BAR.foot * speed,
    overhead: Object.freeze({ ...BAR.overhead, energy: BAR.overhead.energy * strength }) });
  BARS.set(spec, bar);
  return bar;
}

/** A touch of the striker's on the target: when, by which of its segments on which of the target's, and in the rules' units. */
type StrikeContact = {
  readonly time: number;
  readonly by: string;
  readonly on: string;
  readonly closing: number;
  readonly energy: number;
  readonly damage: number;
  /** What it met the target with, as the rules read the contact: the mechanism that priced the target's wound. */
  readonly mechanism: Mechanism;
  /** The effective mass the striking segment met on its own side, kg. */
  readonly kg: number;
  /** The effective mass the contact met on the target's side, kg. */
  readonly struck: number;
};

/**
 * How the asked limb's touch on the mark measured against the bar: a bare hand's against each of
 * its fist's tests; a hand's holding an item against `hard` alone; a foot's against `fast` alone,
 * by its foot's speed (`Bar.foot`), its arm's form null; another effector's (a rat's head) by none, only
 * whether it met the mark with what its action strikes with (`faced`).
 */
type StrikeHit = StrikeContact & {
  /** Its strike point's speed over its last `run` m, m/s; null where it travelled less. */
  readonly speed: number | null;
  /** The cosine between that travel and the surface's normal; null where it travelled less. */
  readonly straight: number | null;
  /** The cosine between that travel and the line from the shoulder to the strike point at contact; null where it travelled less. */
  readonly along: number | null;
  /** How far the elbow was from straight at contact, and the chest from upright, rad; null for a foot. */
  readonly bend: number | null; readonly lean: number | null;
  /** A foot's blow: the speed its bar reads (`Bar.foot`), m/s, and that bar; null for a hand. */
  readonly foot: { readonly speed: number; readonly bar: number } | null;
  /** Which of the bar's tests it met; null for a test the bar does not set the limb. */
  readonly fast: boolean | null; readonly heavy: boolean | null; readonly square: boolean | null; readonly soon: boolean | null;
  readonly lined: boolean | null; readonly extended: boolean | null; readonly upright: boolean | null;
  /**
   * A carried item's blow: what its bar reads (`Bar.held`: a point's closing speed, m/s, else the
   * energy, J) and that bar; null for a limb that holds nothing.
   */
  readonly held: { readonly value: number; readonly bar: number } | null;
  /** Whether a carried item's blow met its bar (`held`); null for a limb that holds nothing. */
  readonly hard: boolean | null;
  /**
   * Whether a carried item's blow met the target with what its action strikes with (`ExecutorPart.meets`); null for a limb that
   * holds nothing.
   */
  readonly faced: boolean | null;
  /** An overhead blow's reading, a club's blow at the head (`Overhead`); null for any other blow. */
  readonly overhead: Overhead | null;
};

/**
 * How a trial came out: `landed`, a touch of the limb on the mark with its declared striking surface while its
 * action ran, the striker up and its action ended; `weak`, on the mark before completion or with another surface;
 * `guarded`, the limb on the target's arms alone, its guard; `elsewhere`, the limb on the
 * target's body but not the mark; `missed`, committed and nothing of the
 * limb's on the target; `abandoned`, begun and ended before committing; `outside`, never in its
 * window; `refused` or `waiting`, never admitted for the reason its readiness gave; `beyond`, its
 * target outside what the skill strikes (`Readiness`' `beyond`), a blow it does not offer; `unbegun`,
 * ordered and never begun by the mind, whose skill no longer admitted it or whose limb a blow it
 * could not let go still held; `fell`, the
 * striker down at any time of the trial; `unreached`, a fight that never came to its moment;
 * `unlaid`, a target the rung lays down not lying by the drill's first moment (`Ending.laid`):
 * the fixture did not reach its case.
 */
type StrikeOutcome =
  | "landed"
  | "weak"
  | "guarded"
  | "elsewhere"
  | "missed"
  | "abandoned"
  | "outside"
  | "refused"
  | "beyond"
  | "waiting"
  | "unbegun"
  | "fell"
  | "unreached"
  | "unlaid";

/**
 * Whether a trial's fixture reached its case and its skill offers the blow there, by its outcome's
 * label: every outcome but `unreached`, `unlaid` and `beyond`. A blow not begun there for any other
 * reason (its skill refused it, the body never came into its window, was still waiting or fell
 * first) is a skill that did not deliver where it was asked, worth nothing there.
 */
export const strikeOffered = (outcome: string | null): boolean =>
  outcome !== null && outcome !== "unreached" && outcome !== "unlaid" && outcome !== "beyond";

/** What a trial came to. */
export type StrikeReading = {
  readonly motion?: SwingMotion;
  readonly outcome: StrikeOutcome;
  /** The drill's last phase before its action, and the reason its readiness last gave. */
  readonly phase: DrillPhase;
  /**
   * The target's phase as the striker sensed it (the `phase` percept, `sensedPhase`) where its
   * trial began: the step the drill was first ready to ask or its action began, whichever came
   * first, else the step the drill had the body; null where it never had it.
   */
  readonly foePhase: string | null;
  /**
   * The target as the striker sensed it then: its posture (`sensedPosture`), how far apart the two
   * were, centre to centre across the ground (the striker's balance centre to the target's sensed
   * centre), m, and the striker's velocity against the target's (`startVelocity`): closing on it
   * and across the line to it, positive to the striker's right, m/s; and how each stood
   * (`Carriages`: the striker's from its view, `ownCarriage`, the target's as sensed, `sensedCarriage`),
   * each absent where it was not read; null where it never sensed it.
   */
  readonly foeAt: {
    readonly posture: string;
    readonly apart: number;
    readonly velocity: readonly [number, number];
    readonly carriages?: Carriages;
  } | null;
  /**
   * Where the striker stood then in the window of the drill's choice, as its menu read it
   * (`MenuEntry.readiness`): the target's offset from the window's middle, ahead and to its right,
   * m (`placeInWindow`); null where its readiness named no window.
   */
  readonly inWindow: readonly [number, number] | null;
  /** How high that window's target was over the striker's lower sole then, m (`Start.height`); null where its readiness named no window. */
  readonly aimHeight: number | null;
  readonly reason: string;
  /** When the drill had the body, s: the bout's start, or the moment its fight was handed to it; null where it never was. */
  readonly handed: number | null;
  /** When the drill was first ready to ask (its readiness said ready, or it asked), s; null where it never was. */
  readonly ready: number | null;
  /** At the action's start: which feet bore on the ground, and the centre of mass's speed over it, m/s; null where it did not start. */
  readonly asked: { readonly bearing: readonly Hand[]; readonly speed: number } | null;
  /** When the action began, committed, released and ended, s; null where it did not. */
  readonly began: number | null; readonly committed: number | null; readonly released: number | null; readonly ended: number | null;
  readonly ending: string | null;
  /**
   * A hand's first touch on the mark with the intended mechanism, or else its fastest; a foot's
   * fastest; another effector's as a hand's, its end's touch (the effector and what it carries, a
   * rat's jaw); null where none.
   */
  readonly hit: StrikeHit | null;
  /** The bar the striker's blow was judged by (`barOf` its body). */
  readonly bar: Bar;
  /**
   * The hit points each of the target's segments lost to the striking limb's touches (its effector,
   * what it carries, and the segments up to its base, as a target's arm is read) and to its teeth's
   * presses held (`load` blows) while its action ran, by the segment touched: a touch after, or by
   * another limb, is what came next, not the strike's.
   */
  readonly dealt: Readonly<Record<string, number>>;
  /** The hit points the striker lost in its contacts with the target over the trial (from `handed`, as `dealt`), any part on any part. */
  readonly taken: number;
  /**
   * Where the drill let its action go (`StillCondition.letGo`): when it let it go and when the
   * hand was back at its guard (`BACK`), s (null where it was not by the trial's end), and the hit
   * points the striker lost from the let-go until then; absent where it did not let one go.
   */
  readonly letGo?: { readonly at: number; readonly again: number | null; readonly opening: number };
  /**
   * From its action's end until the limb was back at its guard and still (`BACK`), s: the rest of
   * its cycle before it can begin again; null where it was not within `Ending.recover` s, or its
   * action was let go or did not end.
   */
  readonly recovers: number | null;
  /**
   * The limb's nearest approach to where its action aimed (`ActionStatus.aim`), m, over the steps
   * the reader saw it under way, a hand's by its fist; null where it never said.
   */
  readonly nearest: number | null;
  /**
   * The percepts it left the striker in once its limb was back at its guard after its action ended
   * (`recovers`), by name: the range head to head across the ground to the target (`range`, m: the
   * striker's head to the target's `marks.high`), and centre to centre (`apart`, m, as the trial's
   * start reads it, `Sensed`); null where its limb was not back, or its action was let go or did not end.
   */
  readonly exit: { readonly range: number; readonly apart?: number } | null;
  readonly down: boolean;
  /**
   * Whether the target went down from its action's start to the trial's end, having stood at that
   * start: the fall a blow brings about, read through the settle after it (`Ending.settle`); null
   * where its action did not begin or the target was already down.
   */
  readonly felled: boolean | null;
  readonly seconds: number;
};

/** The hit points a trial took from the target, every segment's together (`StrikeReading.dealt`). */
function dealtIn(r: Pick<StrikeReading, "dealt">): number {
  let sum = 0;
  for (const on in r.dealt) sum += r.dealt[on]!;
  return sum;
}

/**
 * **What a blow's value is made of**: the life its trial took from the target less the life the
 * striker lost (`net`, hit points), and its action's cycle, from its start until the limb was back
 * at its guard (`recovers`), or to the trial's end where it was not (`cycle`, s), before a fall's
 * rise is added. None for a trial whose action did not begin, or began on the step its trial
 * ended: a cycle of no length is no action played.
 */
export function strikeTrade(
  r: Pick<StrikeReading, "began" | "ended" | "recovers" | "seconds" | "dealt" | "taken">,
): { readonly net: number; readonly cycle: number } | null {
  if (r.began === null) return null;
  const cycle = (r.ended !== null && r.recovers !== null ? r.ended + r.recovers : r.seconds) - r.began;
  return cycle > 0 ? { net: dealtIn(r) - r.taken, cycle } : null;
}

/**
 * **The limb back at its guard**, as the body reads it: its strike point within `within` m of where
 * it was when its action began, against the segment it is carried from (`EffectorSpec.base`: a
 * hand's chest, a foot's lower trunk) and turned with it, and moving against that at no more than
 * `still` m/s.
 */
const BACK = Object.freeze({ within: .05, still: .3 });

/**
 * When a trial ends: the protocol's longest, how long it runs on after the action's end, how long
 * it waits after the action's end or its let-go for the limb back at its guard (`recover`), and how
 * long the striker may wait to be admitted `settled` s after the drill has the body. A trial whose
 * target its skill refuses as `beyond` ends there: standing as the drill stands it, it stays so. A
 * target the rung lays down (`laid`) stays a target while the striker senses it down, still
 * falling or settling into its band: a refusal ends its trial only once the striker, having sensed
 * it down, senses it up again.
 */
interface Ending {
  readonly seconds: number;
  readonly settle: number;
  readonly recover: number;
  readonly settled: number;
  readonly patience: number;
  readonly motion?: true;
  /**
   * How the rung lays its target down (a shove at a segment, m/s of its mass): it lies once its
   * middle trunk's centre is under `LIES` of its height as built.
   */
  readonly laid?: { readonly segment: string; readonly speed: number };
}

/**
 * A laid target lies once its middle trunk's centre is under this share of its height as built
 * (`Ending.laid`): a body folded sitting holds it above.
 */
const LIES = 1 / 3;

/** A strike a fight threw has no drill: lost, as a drill that says nothing is (`Thrown`). */
const FREE: DrillStatus = Object.freeze({ phase: "lost", reason: "" });

/** Where the striker's drill is (`DrillStatus`), as its script says; lost where it says nothing yet. */
const drillOf = (duel: BuiltBout["duel"]): DrillStatus => duel.scripted("left") as DrillStatus | null ?? FREE;

/**
 * **How a trial's strike is thrown**: by the bout's left side as its drill script asks
 * (`DRILLED`), or as a fight threw it (`fought`): the side that threw it and its action's id
 * (`ActionStatus.id`), begun the step before the reader is made; no script asks it.
 */
export type Thrown = { readonly by: "drill" } | { readonly by: "fight"; readonly striker: Side; readonly action: number };

/** A strike the bout's left side throws as its drill script asks (`Thrown`). */
export const DRILLED: Thrown = Object.freeze({ by: "drill" });

/**
 * **What a strike's reader reads**: the limb asked and the mark it is asked at (`asked`), how its
 * trial ends (`Ending`), and how it is thrown (`Thrown`).
 */
interface StrikeAsked {
  readonly asked: { readonly mark: Mark } & Limb;
  readonly ending: Ending;
  readonly thrown: Thrown;
}

/** The length of the vector `x`, `y`, `z`. */
const lengthOf = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

/** A body's own origin, in its frame. */
const ORIGIN: Vec3 = [0, 0, 0];

/**
 * **The strike point of a trial's limb**: a hand's fist, or the face of what it holds that its
 * action meets with (`faceOf`), its item's aim where it has none such; a foot's own. It is read in
 * the world (`toRef`) and against the segment the limb is carried from (`againstBaseToRef`).
 */
class StrikePoint {
  private readonly limb: BuiltSegment;
  private readonly base: BuiltSegment;
  /** Where the point is on the limb, in the limb's frame at the reference pose. */
  private at: Vec3;
  private readonly world = new Vector3();
  private readonly origin = new Vector3();
  private readonly turn = new Quaternion();

  constructor(limb: BuiltSegment, base: BuiltSegment, at: Vec3) {
    this.limb = limb;
    this.base = base;
    this.at = at;
  }

  /** Puts the point at another place on the limb. */
  moveTo(at: Vec3): void {
    this.at = at;
  }

  /** The point in the world, into `out`. */
  toRef(out: Vector3): Vector3 {
    return pointOfToRef(this.limb, this.at, out);
  }

  /** The point against its base, in the base's turn, into `out`. */
  againstBaseToRef(out: Vector3): Vector3 {
    pointOfToRef(this.limb, this.at, this.world);
    pointOfToRef(this.base, ORIGIN, this.origin);
    turnOfToRef(this.base, this.turn);
    return this.world.subtractToRef(this.origin, out).applyRotationQuaternionToRef(Quaternion.InverseToRef(this.turn, this.turn), out);
  }
}

/** A hand's arm at one step: where its shoulder is, world, m; how far its elbow is from straight and its chest from upright, rad. */
interface ArmSample {
  readonly shoulder: Vec3;
  readonly bend: number;
  readonly lean: number;
}

/** **A hand's arm**, what a punch's form is read by: its shoulder, its elbow, and the chest it is carried from. */
class Arm {
  private readonly upperArm: BuiltSegment;
  /** The shoulder's centre, in the upper arm's frame at the reference pose. */
  private readonly centre: Vec3;
  private readonly elbow: ReadJoint;
  /** The elbow's angle at its range's straight end, rad. */
  private readonly straight: number;
  private readonly chest: BuiltSegment;
  private readonly shoulder = new Vector3();
  private readonly turn = new Quaternion();
  private readonly up = new Vector3();
  private readonly angles: number[] = [];

  /** The arm of `body`'s hand `effector`, carried from `chest`. It throws where the hand has no shoulder or elbow. */
  constructor(body: BuiltBody, effector: string, chest: BuiltSegment) {
    const spec = body.spec;
    const shoulderJoint = spec.joints.find((joint) => joint.child === limbAbove(spec, effector, 2));
    const upperArm = shoulderJoint && body.segments.get(shoulderJoint.child);
    const elbowJoint = spec.joints.find((joint) => joint.child === limbAbove(spec, effector, 1));
    const elbow = elbowJoint && body.joints.get(elbowJoint.name);
    if (!shoulderJoint || !upperArm || !elbowJoint || !elbow) {
      throw new Error(`the striker's ${effector} has no shoulder or elbow to read a punch's form by`);
    }
    this.upperArm = upperArm;
    this.centre = shoulderJoint.centre.value;
    this.elbow = elbow;
    this.straight = elbowJoint.dofs[0]!.min.value;
    this.chest = chest;
  }

  /** The arm as this step left it. */
  sample(): ArmSample {
    pointOfToRef(this.upperArm, this.centre, this.shoulder);
    this.up.set(0, 1, 0).applyRotationQuaternionToRef(turnOfToRef(this.chest, this.turn), this.up);
    return {
      shoulder: [this.shoulder.x, this.shoulder.y, this.shoulder.z],
      bend: jointAngles(this.elbow, this.angles)[0]! - this.straight,
      lean: acos(Math.max(-1, Math.min(1, this.up.y))),
    };
  }
}

/**
 * One step of the strike point's path while its action runs: when, where the point is, world, m,
 * and a hand's arm then; null for a limb with no arm.
 */
interface PathSample {
  readonly time: number;
  readonly point: Vec3;
  readonly arm: ArmSample | null;
}

/** The strike point's travel into a contact: its speed, m/s, and its direction, world, a unit vector. */
interface Travel {
  readonly speed: number;
  readonly direction: Vec3;
}

/** **The strike point's path**: where the point is each step its action runs (`take`), and its travel into a contact (`approach`). */
class PathWatch {
  private readonly point: StrikePoint;
  private readonly arm: Arm | null;
  /** How far back from a contact the point's travel into it is read, m (`Bar.run`). */
  private readonly run: number;
  private readonly samples: PathSample[] = [];
  private readonly at = new Vector3();

  constructor(point: StrikePoint, arm: Arm | null, run: number) {
    this.point = point;
    this.arm = arm;
    this.run = run;
  }

  /** Reads the point as this step left it, at `time`. */
  take(time: number): PathSample {
    this.point.toRef(this.at);
    const sample: PathSample = { time, point: [this.at.x, this.at.y, this.at.z], arm: this.arm ? this.arm.sample() : null };
    this.samples.push(sample);
    return sample;
  }

  /** The place in `samples` of the last step before `time`, or -1. */
  private indexBefore(time: number): number {
    let end = this.samples.length - 1;
    while (end >= 0 && this.samples[end]!.time >= time) end--;
    return end;
  }

  /** The last step before `time`; null where there is none. */
  before(time: number): PathSample | null {
    return this.samples[this.indexBefore(time)] ?? null;
  }

  /** The point's travel over its last `run` m before `time`; null where it travelled less. */
  approach(time: number): Travel | null {
    const end = this.indexBefore(time);
    if (end < 0) return null;
    const last = this.samples[end]!;
    const [ex, ey, ez] = last.point;
    for (let k = end - 1; k >= 0; k--) {
      const one = this.samples[k]!;
      const far = lengthOf(ex - one.point[0], ey - one.point[1], ez - one.point[2]);
      if (far < this.run) continue;
      const next = this.samples[k + 1]!;
      const near = lengthOf(ex - next.point[0], ey - next.point[1], ez - next.point[2]);
      const f = far === near ? 0 : (far - this.run) / (far - near);
      const at = one.time + f * (next.time - one.time);
      const tx = ex - (one.point[0] + f * (next.point[0] - one.point[0]));
      const ty = ey - (one.point[1] + f * (next.point[1] - one.point[1]));
      const tz = ez - (one.point[2] + f * (next.point[2] - one.point[2]));
      const length = lengthOf(tx, ty, tz);
      return { speed: this.run / (last.time - at), direction: [tx / length, ty / length, tz / length] };
    }
    return null;
  }
}

/**
 * **The watch for the limb back at its guard** (`BACK`): from the step the drill lets its action
 * go, or else from its action's end, until the strike point is back where it was when its action
 * began, and still.
 */
class GuardWatch {
  private readonly point: StrikePoint;
  /** The strike point against its base where its action began, as the last step left it, and as this one does. */
  private readonly rest = new Vector3();
  private readonly was = new Vector3();
  private readonly held = new Vector3();
  /** When the drill let its action go; null where it did not. */
  private letAt: number | null = null;
  /** When the watch began where the drill let nothing go, at the action's end. */
  private watching: number | null = null;
  /** When the limb was back. */
  private again: number | null = null;

  constructor(point: StrikePoint) {
    this.point = point;
  }

  /** Takes the guard's place: where the strike point is as its action begins. */
  rests(): void {
    this.point.againstBaseToRef(this.rest);
  }

  /**
   * One step of the watch, `dt` s long, ending at `time`. `letGo` says the drill lets its action
   * go now, and `ended` when the action ended, null while it runs. It answers whether the limb
   * came back on this step.
   */
  take(time: number, dt: number, letGo: boolean, ended: number | null): boolean {
    const begun = this.letAt !== null || this.watching !== null;
    if (!begun && letGo) {
      this.letAt = time;
      this.point.againstBaseToRef(this.was);
      return false;
    }
    if (!begun && ended !== null) {
      this.watching = ended;
      this.point.againstBaseToRef(this.was);
      return false;
    }
    if (!begun || this.again !== null) return false;
    this.point.againstBaseToRef(this.held);
    const moved = Vector3.Distance(this.held, this.was) / dt;
    const back = Vector3.Distance(this.held, this.rest) <= BACK.within && moved <= BACK.still;
    if (back) this.again = time;
    this.was.copyFrom(this.held);
    return back;
  }

  /** When the drill let its action go; null where it did not. */
  letGo(): number | null {
    return this.letAt;
  }

  /** When the limb was back at its guard; null where it is not yet. */
  back(): number | null {
    return this.again;
  }

  /** When the watch began: the let-go, or else the action's end; null where it has not. */
  since(): number | null {
    return this.letAt ?? this.watching;
  }

  /** From the action's end until the limb was back, s; null where it was let go, did not end or is not back. */
  recovers(): number | null {
    return this.watching !== null && this.again !== null ? this.again - this.watching : null;
  }
}

/**
 * **The watch of a target the rung lays down** (`Ending.laid`): whether it lay by the drill's
 * first moment, and whether the striker, having sensed it down, has sensed it up again.
 */
class LaidWatch {
  private readonly striker: FightMember;
  private readonly struck: FightMember;
  /** The target's middle trunk, and how high its centre was as built, m. */
  private readonly trunk: { readonly centre: Vector3; update(): void };
  private readonly built: number;
  /** Whether it lay by the drill's first moment; null before that moment. */
  private lay: boolean | null = null;
  private lain = false;
  private risen = false;

  constructor(striker: FightMember, struck: FightMember) {
    this.striker = striker;
    this.struck = struck;
    this.trunk = centreReading(struck.built, "middleTrunk");
    this.trunk.update();
    this.built = this.trunk.centre.y;
  }

  /** One step of the watch; `settled` says the drill's first moment has come. */
  take(settled: boolean): void {
    if (this.lay === null && settled) {
      this.trunk.update();
      this.lay = this.trunk.centre.y < LIES * this.built;
    }
    if (this.risen) return;
    const down = this.striker.senses().others.some((one) => one.id === this.struck.id && one.down);
    this.risen = this.lain && !down;
    this.lain ||= down;
  }

  /** Whether the target was not lying at the drill's first moment: the fixture did not reach its case. */
  unlaid(): boolean {
    return this.lay === false;
  }

  /** Whether the striker has sensed the target down and then up again. */
  stood(): boolean {
    return this.risen;
  }
}

/**
 * The target as the striker sensed it at a moment of its trial (`sensedFoe`), and where the
 * striker stood then in the window of the drill's choice.
 */
interface Sensed {
  readonly phase: string;
  readonly at: StrikeReading["foeAt"];
  readonly window: StrikeReading["inWindow"];
  readonly height: StrikeReading["aimHeight"];
}

/** What a trial asks of its striker: the limb, the mark, and the skill its drill script asks, where it names one. */
interface Asking {
  readonly effector: string;
  readonly mark: Mark;
  readonly skill: string | undefined;
}

/**
 * **What a trial reads of its striker as a step left it**: the target as the striker senses it
 * (`sensed`), the feet it stands on (`footing`), and the range between the two heads (`range`).
 */
class StrikerSenses {
  private readonly striker: FightMember;
  private readonly struck: FightMember;
  private readonly skills: Skills;
  private readonly asking: Asking;
  /** The striker's view, where its body is under the command layers. */
  private readonly view: BodyView | null;
  private readonly head: { readonly centre: Vector3; update(): void };
  private readonly theirHead: { readonly centre: Vector3; update(): void };
  private readonly segments: readonly BuiltSegment[];
  private readonly mass: number;
  private readonly velocity = new Vector3();

  constructor(striker: FightMember, struck: FightMember, skills: Skills, asking: Asking) {
    this.striker = striker;
    this.struck = struck;
    this.skills = skills;
    this.asking = asking;
    this.view = striker.body.commanded?.view ?? null;
    this.head = centreReading(striker.built, "head");
    this.theirHead = centreReading(struck.built, struck.built.spec.marks.high);
    this.segments = [...striker.built.segments.values()];
    this.mass = this.segments.reduce((sum, segment) => sum + segment.rigid.mass, 0);
  }

  /** The range head to head across the ground to the target, m. */
  range(): number {
    this.head.update();
    this.theirHead.update();
    const dx = this.theirHead.centre.x - this.head.centre.x;
    const dz = this.theirHead.centre.z - this.head.centre.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  /** The striker's centre of mass's velocity over the ground, m/s. */
  private moving(): { readonly x: number; readonly z: number } {
    let x = 0;
    let z = 0;
    for (const segment of this.segments) {
      segment.body.linearVelocityToRef(this.velocity);
      x += segment.rigid.mass * this.velocity.x;
      z += segment.rigid.mass * this.velocity.z;
    }
    return { x: x / this.mass, z: z / this.mass };
  }

  /**
   * Where the striker stands in the window of the drill's choice (`placeInWindow`), as its menu
   * reads it, and how high the window's target is over its lower sole; null where it names none.
   */
  private placed(): Pick<Sensed, "window" | "height"> {
    const { view, skills, asking } = this;
    if (!view) return { window: null, height: null };
    const entry = skills.actions.menu().find((one) => one.limb === asking.effector && one.foe === this.struck.id
      && covers(one.region, { kind: "mark", mark: asking.mark }) && (asking.skill === undefined || one.skill === asking.skill));
    const ready = entry?.readiness;
    if (!((ready?.kind === "ready" || ready?.kind === "position") && ready.window)) return { window: null, height: null };
    const centre = view.legs.centre;
    const window = placeInWindow(ready.window, centre.x, centre.z, skills.report.legs.heading);
    return { window, height: windowHeight(ready.window, view) };
  }

  /**
   * The target as the striker senses it: its phase (`sensedPhase`), posture (`sensedPosture`),
   * how far apart the two are, and the striker's velocity against the target's sensed one, along
   * the line between them and across it (`startVelocity`).
   */
  sensed(): Sensed {
    this.head.update();
    const at = this.striker.body.observe().centre;
    const body: Sensing = {
      spec: this.striker.built.spec,
      senses: this.striker.senses(),
      head: this.head.centre,
      view: this.view,
      at: { x: at[0], y: at[1], z: at[2] },
      going: this.moving(),
    };
    const foe = sensedFoe(body, this.struck.id);
    return { phase: foe.phase, at: foe.at, ...foe.at ? this.placed() : { window: null, height: null } };
  }

  /** Which feet bear on the ground, and the centre of mass's speed over it. */
  footing(): NonNullable<StrikeReading["asked"]> {
    const { x, z } = this.moving();
    const contacts = this.striker.body.observe().contacts;
    const bears = (side: Side): boolean =>
      contacts.some((contact) => contact.segment === `foot.${side}` && contact.fixed !== null && contact.impulse > 0);
    return { bearing: SIDES.filter(bears), speed: Math.sqrt(x * x + z * z) };
  }
}

/** A body's arms, hand to upper arm: what a guard meets a blow with. */
const armsOf = (spec: BodySpec): ReadonlySet<string> =>
  new Set(SIDES.flatMap((side) => [0, 1, 2].flatMap((steps) => limbAbove(spec, `hand.${side}`, steps) ?? [])));

/** A limb's striking end: the effector and what it carries (a rat's head, its jaw); what a hit is read from. */
const endOf = (spec: BodySpec, effector: string): ReadonlySet<string> =>
  new Set([effector, ...spec.joints.filter((joint) => joint.parent === effector).map((joint) => joint.child)]);

/**
 * A striking limb: its end (`endOf`) and the segments above it up to the segment `base` it is
 * carried from, as a target's arm is read (`armsOf`): a hand to its upper arm, a foot to its thigh.
 */
function strikingOf(spec: BodySpec, effector: string, base: string): ReadonlySet<string> {
  const striking = new Set(endOf(spec, effector));
  for (let at = limbAbove(spec, effector, 1); at !== undefined && at !== base; at = limbAbove(spec, at, 1)) striking.add(at);
  return striking;
}

/** A touch of the striker's on the target (`StrikeContact`), and the surface's normal there, from the striker into the target. */
interface Touch {
  readonly contact: StrikeContact;
  readonly normal: Vec3;
}

/** When a trial's action began, committed, released and ended, s; null where it did not. */
interface ActionTimes {
  began: number | null;
  committed: number | null;
  released: number | null;
  ended: number | null;
}

/** `degrees` in radians. */
const radians = (degrees: number): number => degrees * Math.PI / 180;

/** The cosine between a travel's `direction` and the line from `shoulder` to `point`. */
function alongArm(direction: Vec3, point: Vec3, shoulder: Vec3): number {
  const ax = point[0] - shoulder[0];
  const ay = point[1] - shoulder[1];
  const az = point[2] - shoulder[2];
  const arm = lengthOf(ax, ay, az) || 1;
  return (direction[0] * ax + direction[1] * ay + direction[2] * az) / arm;
}

/**
 * **A strike's reader** (`readStrike`). After each step it finds the trial's action and has each
 * watch read its part: the action's times, the strike point's path, the limb back at its guard, a
 * laid target, an overhead blow's club. Its reading judges the limb's touches on the target against the bar
 * (`hitOf`) and says how the trial came out (`outcomeOf`).
 */
class StrikeReader implements Reader<StrikeReading> {
  private readonly world: BuiltBout["world"];
  private readonly duel: BuiltBout["duel"];
  private readonly catalog: BuiltBout["catalog"];
  private readonly limb: Limb;
  private readonly mark: Mark;
  private readonly ending: Ending;
  private readonly thrown: Thrown;
  private readonly striker: FightMember;
  private readonly struck: FightMember;
  private readonly skills: Skills;
  /** When the trial's seconds are counted from, s: the bout's start, or the step a fight's strike was first read. */
  private readonly since: number;
  private readonly hand: Hand | null;
  private readonly effector: string;
  /** The limb's segment on the striker's body. */
  private readonly segment: BuiltSegment;
  /** Whether the asked hand holds an item: its blow is judged by the carried item's bar (`Bar.held`) and its strike point is the item's. */
  private readonly armed: boolean;
  private readonly bar: Bar;
  /** The target's segments at the mark, and its arms (`armsOf`). */
  private readonly marked: ReadonlySet<string>;
  private readonly arms: ReadonlySet<string>;
  /** The limb's striking end (`endOf`) and the whole striking limb (`strikingOf`). */
  private readonly end: ReadonlySet<string>;
  private readonly striking: ReadonlySet<string>;
  /** The striker's view, where its body is under the command layers: where its fists were as its last step read them. */
  private readonly view: BodyView | null;
  private readonly point: StrikePoint;
  private readonly senses: StrikerSenses;
  private readonly path: PathWatch;
  private readonly guard: GuardWatch;
  private readonly laid: LaidWatch | null;
  private readonly motion: SwingWatch | null;
  /** An overhead blow's watch, made where the action begins and is an overhead blow: a blunt held blow at the high mark. */
  private fromAbove: OverheadWatch | null = null;
  /** What the action asked meets the target with (`ExecutorPart.meets`), read where it begins: blunt where its executor says none. */
  private meets: Mechanism = "blunt";
  /** The actions the fight asked before the drill had the body. */
  private readonly before = new Set<number>();
  /** The trial's action (`ActionStatus.id`); null until it begins. */
  private id: number | null = null;
  private readonly times: ActionTimes = { began: null, committed: null, released: null, ended: null };
  /** The drill's last phase before its action, and the reason its readiness last gave. */
  private phase: DrillPhase = "lost";
  private reason = "";
  /** When the drill had the body, and whether a fight had it first. */
  private handed: number | null = null;
  private fought = false;
  private ready: number | null = null;
  private asked: StrikeReading["asked"] = null;
  /** The target as the striker sensed it where its trial began, and where the drill had the body. */
  private foeBegan: Sensed | null = null;
  private atHand: Sensed | null = null;
  private nearest: number | null = null;
  private exit: StrikeReading["exit"] = null;
  private down = false;
  /** Whether the target has gone down since the action began, standing at its start (`StrikeReading.felled`). */
  private felled: boolean | null = null;
  private readonly tip = new Vector3();

  constructor({ world, duel, catalog }: Pick<BuiltBout, "world" | "duel" | "catalog">, { asked, ending, thrown }: StrikeAsked) {
    const strikerSide: Side = thrown.by === "fight" ? thrown.striker : "left";
    const striker = duel.duelists[strikerSide];
    const struck = duel.duelists[strikerSide === "left" ? "right" : "left"];
    const skills = striker.minded.skills;
    if (!skills) throw new Error("the striker runs no skills");
    const effector = effectorOf(asked);
    const hand = handOf(asked);
    const target = struck.built.spec;
    const segment = striker.built.segments.get(effector);
    if (!segment) throw new Error(`the striker has no ${effector}`);
    this.motion = ending.motion ? swingMotion(striker.built, effector) : null;
    const spec = striker.built.spec;
    /** The segment the effector is carried from (`EffectorSpec.base`): a hand's upper trunk, a foot's lower trunk, a rat's head's trunk. */
    const baseName = spec.effectors?.find((one) => one.segment === effector)?.base;
    const base = baseName === undefined ? undefined : striker.built.segments.get(baseName);
    if (baseName === undefined || !base) throw new Error(`the striker's ${effector} has no base to read it against`);
    const arm = hand === null ? null : new Arm(striker.built, effector, base);
    /** The skill its drill script asks. */
    const drilled = thrown.by === "fight" ? undefined : (duel.recipe.scripts?.left as { readonly skill?: string } | undefined)?.skill;
    this.world = world;
    this.duel = duel;
    this.catalog = catalog;
    this.limb = asked;
    this.mark = asked.mark;
    this.ending = ending;
    this.thrown = thrown;
    this.striker = striker;
    this.struck = struck;
    this.skills = skills;
    this.since = thrown.by === "fight" ? world.time : 0;
    this.hand = hand;
    this.effector = effector;
    this.segment = segment;
    this.armed = hand !== null && carriedAt(spec, effector) !== undefined;
    this.bar = barOf(spec);
    this.marked = new Set(regionSegments(target, { kind: "mark", mark: asked.mark }));
    this.arms = armsOf(target);
    this.end = endOf(spec, effector);
    this.striking = strikingOf(spec, effector, baseName);
    this.view = striker.body.commanded?.view ?? null;
    const aim = rigidPoints(spec, segment.spec).get(hand === null ? effectorAim(spec, effector) : aimOf(spec, hand))!.value;
    this.point = new StrikePoint(segment, base, aim);
    this.path = new PathWatch(this.point, arm, this.bar.run);
    this.guard = new GuardWatch(this.point);
    this.laid = ending.laid ? new LaidWatch(striker, struck) : null;
    const asking = { effector, mark: asked.mark, skill: typeof drilled === "string" ? drilled : undefined };
    this.senses = new StrikerSenses(striker, struck, skills, asking);
  }

  afterStep(): void {
    const { world, skills } = this;
    const drill = this.thrown.by === "fight" ? FREE : drillOf(this.duel);
    if (drill.phase === "fighting") {
      this.fought = true;
      for (const one of skills.report.actions) this.before.add(one.id);
      return;
    }
    if (this.handed === null) {
      this.handed = this.fought || this.thrown.by === "fight" ? world.time : 0;
      this.atHand = this.senses.sensed();
    }
    this.laid?.take(world.time >= this.handed + this.ending.settled);
    const action = this.actionNow(drill.phase);
    if (action && this.id === null) this.begin(action);
    if (action?.phase === "commit" && this.times.committed === null) this.times.committed = world.time;
    if (action?.phase === "release" && this.times.released === null) this.times.released = world.time;
    if (this.id !== null && this.times.ended === null && !action) this.times.ended = world.time;
    this.motion?.take(world.time, action ? action.phase : null);
    if (action) this.near(action.aim);
    const back = this.guard.take(world.time, world.dt, drill.phase === "let go", this.times.ended);
    if (back && this.guard.letGo() === null) this.exit = this.left();
    if (this.id === null) this.waits(drill);
    if (this.id !== null && this.times.ended === null) {
      const sample = this.path.take(world.time);
      this.fromAbove?.take(world.time, sample.point[1]);
    }
    this.down ||= this.striker.body.down;
    if (this.felled === false && this.struck.body.down) this.felled = true;
  }

  /**
   * The trial's action as this step left it; undefined where it is not under way. Until it begins
   * it is a fight's strike by its id; or the drill's: the first with the asked limb at a body that
   * the fight did not ask, or the fight's own that the drill carries on from its moment, under
   * way as it takes the body.
   */
  private actionNow(phase: DrillPhase): ActionStatus | undefined {
    const actions = this.skills.report.actions;
    const { id, thrown } = this;
    if (id !== null) return actions.find((one) => one.id === id);
    if (thrown.by === "fight") return actions.find((one) => one.id === thrown.action);
    const limbs = (one: ActionStatus): boolean => one.effector === this.effector && one.target.kind === "body";
    const asked = actions.find((one) => !this.before.has(one.id) && limbs(one));
    return asked ?? (phase === "under way" ? [...actions].reverse().find(limbs) : undefined);
  }

  /** The step the trial's action begins: what is read of the two bodies there, and what the action strikes with. */
  private begin(action: ActionStatus): void {
    const spec = this.striker.built.spec;
    this.id = action.id;
    this.times.began = this.world.time;
    this.asked = this.senses.footing();
    this.foeBegan ??= this.senses.sensed();
    this.felled = this.struck.body.down ? null : false;
    this.meets = this.meetsOf(action.action);
    const face = this.armed && this.hand !== null ? faceOf(spec, this.hand, this.meets) : null;
    if (face) this.point.moveTo(rigidPoints(spec, this.segment.spec).get(face.point)!.value);
    const overhead = this.armed && this.mark === "high" && this.meets === "blunt";
    const bodies = { striker: this.striker.built, hand: this.segment, struck: this.struck.built, marked: this.marked };
    this.fromAbove = overhead ? OverheadWatch.of(bodies, this.bar.overhead) : null;
    this.guard.rests();
  }

  /** What the action `action` meets the target with (`ExecutorPart.meets`): blunt where its executor says none. */
  private meetsOf(action: string): Mechanism {
    const kind = skillOf(this.skills.actions.kit, action);
    if (kind === null || !this.catalog.isKind(kind) || this.catalog.partOf({ kind }).role !== "executor") return "blunt";
    return this.catalog.partLookup.of("executor", { kind }).meets ?? "blunt";
  }

  /** Keeps the limb's nearest approach to where its action aims, `aim`: a bare hand's by its fist as its view read it. */
  private near(aim: ActionStatus["aim"]): void {
    if (!aim) return;
    const bare = this.hand !== null && !this.armed;
    const tip = bare ? this.view?.pointMotion[this.effector]?.knuckles?.position ?? null : this.point.toRef(this.tip);
    if (!tip) return;
    const apart = lengthOf(tip.x - aim[0], tip.y - aim[1], tip.z - aim[2]);
    if (this.nearest === null || apart < this.nearest) this.nearest = apart;
  }

  /** The percepts the action left the striker in, read on the step its limb is back at its guard (`StrikeReading.exit`). */
  private left(): StrikeReading["exit"] {
    const there = this.senses.sensed().at;
    return { range: this.senses.range(), ...(there ? { apart: there.apart } : {}) };
  }

  /** A step before the action begins: where the drill is, and the first step it is ready to ask. */
  private waits(drill: { readonly phase: DrillPhase; readonly reason: string }): void {
    this.phase = drill.phase;
    if ((drill.phase === "ready" || drill.phase === "striking") && this.ready === null) {
      this.ready = this.world.time;
      this.foeBegan ??= this.senses.sensed();
    }
    this.reason = drill.reason;
  }

  get ended(): boolean {
    const { world, ending, times } = this;
    if (world.time >= this.since + ending.seconds) return true;
    const watched = this.guard.since();
    const back = this.guard.back() !== null || watched !== null && world.time >= watched + ending.recover;
    if (times.ended !== null && world.time >= times.ended + ending.settle && back) return true;
    if (this.id !== null || this.handed === null) return false;
    const refused = this.phase === "beyond" && (this.laid === null || this.laid.stood());
    return refused || world.time >= this.handed + ending.settled + ending.patience;
  }

  /** Whether `time` is within the action: from its start to its end, or to now where it runs. */
  private live(time: number): boolean {
    const { began, ended } = this.times;
    return began !== null && time >= began && time <= (ended ?? this.world.time);
  }

  /**
   * The hit points the striker lost in its contacts with the target from `from`, any part on any
   * part (`taken`), and those of them from the let-go until the limb was back (`opening`).
   */
  private lost(from: number): { readonly taken: number; readonly opening: number } {
    const letAt = this.guard.letGo();
    const until = this.guard.back() ?? this.world.time;
    let taken = 0;
    let opening = 0;
    for (const blow of this.duel.blows) {
      if (blow.time < from || !blow.sides.some((other) => other.fighter === this.struck.id)) continue;
      for (const side of blow.sides) {
        if (side.fighter !== this.striker.id) continue;
        taken += side.damage;
        if (letAt !== null && blow.time >= letAt && blow.time <= until) opening += side.damage;
      }
    }
    return { taken, opening };
  }

  /** The striker's touches on the target's body from `from`, each with the surface's normal from the striker into the target. */
  private touches(from: number): readonly Touch[] {
    return this.duel.blows.flatMap((blow): Touch[] => {
      if (blow.kind !== "impact" || blow.time < from) return [];
      const k = blow.sides.findIndex((side) => side.fighter === this.striker.id);
      const by = blow.sides[k];
      const on = blow.sides[1 - k];
      if (!by || !on || on.fighter !== this.struck.id || on.item !== null) return [];
      const sign = k === 0 ? 1 : -1;
      const contact: StrikeContact = {
        time: blow.time, by: by.segment, on: on.segment, closing: blow.closing, energy: blow.energy, damage: on.damage,
        kg: by.kg, struck: on.kg, mechanism: on.mechanism ?? "blunt",
      };
      return [{ contact, normal: [blow.normal[0] * sign, blow.normal[1] * sign, blow.normal[2] * sign] }];
    });
  }

  /** How the limb's touch on the mark measures against the bar (`StrikeHit`). */
  private hitOf({ contact, normal }: Touch): StrikeHit {
    const { bar, hand, meets } = this;
    const travel = this.path.approach(contact.time);
    const at = this.path.before(contact.time);
    const straight = travel && travel.direction[0] * normal[0] + travel.direction[1] * normal[1] + travel.direction[2] * normal[2];
    /** The touch with every test the bar does not set its limb: null. */
    const unjudged: StrikeHit = {
      ...contact, speed: travel?.speed ?? null, straight, along: null, bend: null, lean: null, foot: null, held: null,
      fast: null, heavy: null, square: null, soon: null, lined: null, extended: null, upright: null, hard: null, faced: null,
      overhead: null,
    };
    // Another effector (a rat's head): no person's bar reads it. It meets the mark with what its
    // action strikes with (its teeth's point), or not.
    if (!("hand" in this.limb || "foot" in this.limb)) return { ...unjudged, faced: contact.mechanism === meets };
    if (hand === null) {
      const foot = { speed: travel?.speed ?? 0, bar: bar.foot };
      return { ...unjudged, foot, fast: foot.speed >= foot.bar };
    }
    const form = at === null ? null : at.arm;
    const along = travel === null || at === null || form === null ? null : alongArm(travel.direction, at.point, form.shoulder);
    const bent = form === null ? Math.PI : form.bend;
    const leaning = form === null ? Math.PI : form.lean;
    if (this.armed) {
      const least = this.fromAbove ? bar.overhead.energy : bar.held.energy;
      const energy = least * pairShare(contact.kg, contact.struck, this.struck.built.spec);
      const judged = meets === "point" ? { value: contact.closing, bar: bar.held.point } : { value: contact.energy, bar: energy };
      const back = this.guard.recovers() !== null;
      const overhead = this.fromAbove
        ? this.fromAbove.reading({
          time: contact.time, energy: contact.energy, bar: judged.bar, travel, bent, bend: radians(bar.bend), back,
        })
        : null;
      const hard = judged.value >= judged.bar;
      return { ...unjudged, along, bend: bent, lean: leaning, held: judged, hard, faced: contact.mechanism === meets, overhead };
    }
    return { ...unjudged, along, bend: bent, lean: leaning,
      fast: travel !== null && travel.speed >= bar.speed[hand], heavy: contact.kg >= bar.mass[hand],
      square: straight !== null && straight >= cos(radians(bar.cone)),
      soon: this.times.began !== null && contact.time - this.times.began <= bar.within,
      lined: along !== null && along >= cos(radians(bar.along)),
      extended: bent <= radians(bar.bend), upright: leaning <= radians(bar.lean) };
  }

  /** How the trial came out (`StrikeOutcome`), given the hit it is read by and the limb's touches on the target while its action ran. */
  private outcomeOf(hit: StrikeHit | null, byLimb: readonly Touch[]): StrikeOutcome {
    if (this.handed === null) return "unreached";
    if (this.laid?.unlaid()) return "unlaid";
    if (this.down) return "fell";
    if (hit) {
      const formed = hit.overhead === null || hit.overhead.short.length === 0;
      return hit.faced !== false && this.times.ended !== null && formed ? "landed" : "weak";
    }
    if (byLimb.length) return byLimb.every(({ contact }) => this.arms.has(contact.on)) ? "guarded" : "elsewhere";
    if (this.times.committed !== null) return "missed";
    if (this.id !== null) return "abandoned";
    if (this.phase === "position") return "outside";
    if (this.phase === "beyond") return "beyond";
    if (this.phase === "waiting") return "waiting";
    if (this.phase === "striking") return "unbegun";
    return "refused";
  }

  /**
   * The hit points each of the target's segments lost to the striking limb while its action ran
   * (`StrikeReading.dealt`): to its `touches`, and to its teeth's presses held on the target (a
   * `load`, `readLoads`), which wound as they hold, past the touch that began them.
   */
  private dealt(touches: readonly Touch[]): Readonly<Record<string, number>> {
    const dealt: Record<string, number> = {};
    for (const { contact } of touches) {
      if (this.striking.has(contact.by) && this.live(contact.time)) dealt[contact.on] = (dealt[contact.on] ?? 0) + contact.damage;
    }
    for (const blow of this.duel.blows) {
      if (blow.kind !== "load" || !this.live(blow.time)) continue;
      const by = blow.sides.find((side) => side.fighter === this.striker.id);
      const on = blow.sides.find((side) => side.fighter === this.struck.id);
      if (by && on && on.item === null && this.striking.has(by.segment)) dealt[on.segment] = (dealt[on.segment] ?? 0) + on.damage;
    }
    return dealt;
  }

  reading(): StrikeReading {
    const { id, times, guard } = this;
    // The trial's blows: those from the step the drill had the body, the bout's start but in a fight, whose earlier blows are the fight's.
    const from = this.handed ?? 0;
    const { taken, opening } = this.lost(from);
    const touches = this.touches(from);
    const byLimb = touches.filter(({ contact }) => this.end.has(contact.by) && this.live(contact.time));
    const hits = byLimb.filter(({ contact }) => this.marked.has(contact.on)).map((touch) => this.hitOf(touch));
    const fastest = hits.reduce<StrikeHit | null>((best, one) => best === null || (one.speed ?? 0) > (best.speed ?? 0) ? one : best, null);
    const hit = "foot" in this.limb ? fastest : hits.find((one) => one.faced !== false) ?? fastest;
    const ledger = id === null ? undefined : this.skills.report.ledger.find((record) => record.id === id);
    const foe = this.foeBegan ?? this.atHand;
    const letAt = guard.letGo();
    return {
      outcome: this.outcomeOf(hit, byLimb), phase: this.phase, foePhase: foe?.phase ?? null, foeAt: foe?.at ?? null,
      inWindow: foe?.window ?? null, aimHeight: foe?.height ?? null, reason: this.reason, handed: this.handed,
      ready: this.ready ?? times.began, asked: this.asked, ...times, ending: ledger?.ending.kind ?? null, hit, bar: this.bar,
      dealt: this.dealt(touches), taken,
      ...(letAt === null ? {} : { letGo: { at: letAt, again: guard.back(), opening } }),
      recovers: guard.recovers(), nearest: this.nearest, exit: this.exit, down: this.down, felled: this.felled, seconds: this.world.time,
      ...(this.motion ? { motion: this.motion.reading() } : {}),
    };
  }
}

/**
 * The reader of a trial in which a striker asks one action with a limb at the other side's mark
 * (`StrikeAsked`), ending as its `ending` says, a hand's judged by its body's bar (`barOf`). A
 * drill's striker is the bout's left side, led by the drill script (`Duel.scripted`,
 * `drillOf`), and its actions while its drill is fighting (`DrillPhase`) are the fight's, not
 * the drill's. A strike a fight threw is read the same way from the step the reader is made, its
 * `ending` seconds counted from there: a bout's strikes read as a drill's trials are.
 */
export function readStrike(built: Pick<BuiltBout, "world" | "duel" | "catalog">, asked: StrikeAsked): Reader<StrikeReading> {
  return new StrikeReader(built, asked);
}
