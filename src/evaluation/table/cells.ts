/**
 * **The table's cells**: every body by loadout by skill Option Mind is asked to do, each with the
 * drill readings that value it in the game's own terms (`Judge`), read against the cell's baseline.
 * A cell reads its skill on its own merit, in a drill built for it, and never in a fight.
 * A loadout is a record of slots (`Loadout`, the two hands), so a slot added to
 * it (a worn piece) adds to the loadout axis without reshaping a cell. A skill has a cell on a body
 * holding a loadout where it is done there (`Skill.has`): a blow, where the table's mind offers it
 * (`strikesBy`), so the table lists no blow its mind does not have.
 */
import { loadoutKey, type Carried, type Loadout } from "../../core/bodies/items/carried.ts";
import { REPRESENTATIVE } from "../loadouts.ts";
import { modelHolding, modelHoldingChecked, type BodyModel } from "../../core/bodies/models.ts";
import { isRefused } from "../../core/refusal.ts";
import type { TechniqueName } from "../../skills/recovery/shared/technique.ts";
import { createRising } from "../rising.ts";
import { createStrikeCases } from "../strike/cases.ts";
import { createLocomotionCases } from "../locomotion/cases.ts";
import { createWayUpCases } from "../way-up/cases.ts";
import { ATTEMPT_CAP } from "../way-up/read.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** The bodies the table reads: the Warrior, the Rogue, the Skeleton and the rat. */
export const TABLE_BODIES: readonly BodyModel[] = Object.freeze(["man", "woman", "skeleton", "rat"]);

/** The loadouts the table reads: the five minds are rated on (`REPRESENTATIVE`), each on the bodies that can hold it. */
export const TABLE_LOADOUTS: readonly Loadout[] = REPRESENTATIVE;

/**
 * The mind every cell reads: the drills' Option Mind (`option-ranked`), so no profile and no tree
 * search decides what it does in a cell.
 */
const TABLE_MIND = "option-ranked";

/**
 * **How a reading is valued** (its judge, `JUDGES`, `judge.ts`): a way up's seconds an attempt (`way-up`); a move's
 * seconds lost against its orders (`orders`); a blow's life traded a second of its cycle
 * (`strike`); a cover's life lost to the opponent's blows (`cover`); a step out of a blow's way's share
 * of the punches thrown at it taken (`evade`).
 */
export type Judge = "way-up" | "orders" | "strike" | "cover" | "evade";

/**
 * **What a strike's figure reads of its hit** (`StrikeHit`), beside its value: a fist's speed over
 * its last run in (`fist`), a foot's (`foot`), a held blow's energy (`energy`), a point's closing
 * speed (`point`), a bite's teeth's closing speed (`teeth`); the person's figure for each is `BAR`'s
 * (`personOf`), a bite's none.
 */
export type HitFigure = "fist" | "foot" | "energy" | "point" | "teeth";

/**
 * **One drill reading of a cell**: the evaluation, its protocol and the subject it reads, how its
 * trials are valued, and whether only the rows on the cell's loadout are read, where the drill lays
 * its trials out by loadout rather than by subject (`byLoadout`); a strike's, what its figure reads
 * of the hit.
 */
export type Reading = {
  readonly drill: string;
  readonly protocol: string;
  readonly subject: string;
  readonly byLoadout?: true;
} & ({ readonly judge: "strike"; readonly hit: HitFigure } | { readonly judge: Exclude<Judge, "strike"> });

/**
 * **Which of a look's trials its strips show, and when** (`look.mjs`): those whose condition holds,
 * for each field named, one of its values (`of`; none, the first of each way a trial came out); with
 * a `stride`, one whole stride of the actor's, from the first landing of a foot past `after` s to
 * that foot's next, its `frames` spread over it, side on: what a looker reads a walk's stance by, of
 * the steps the feet reader reads; and beside each trial's strip, one through each of its `spans`,
 * the `seconds` s from its order to travel, to stop, or to go another way: a dash's fourteen frames over
 * seventeen seconds drew its start and its stop in one or two frames each, so neither could be judged.
 */
export type Strips = {
  readonly of?: Readonly<Record<string, readonly (string | number | boolean)[]>>;
  readonly stride?: { readonly after: number; readonly frames: number };
  readonly spans?: readonly Span[];
};

/**
 * A span of a trial a strip is drawn through (`Strips.spans`), `seconds` s: from its order to travel, to stop, or the first to go
 * another way (`turn`), of those `after` s where given.
 */
export type Span = { readonly from: "start" | "stop" | "turn"; readonly seconds: number; readonly after?: number };

/**
 * **A cell**: its body, loadout and skill, what its value is in words (`value`), its readings, and
 * how many of their trials a look at its skill plays, spread over them (`lookTrials`; 32 where none),
 * how many times it plays each (`lookDraws`; once where none), and which of them its strips show
 * and when (`lookStrips`; none, the first of each way a trial came out, then spread over the rest,
 * each as its skill acts).
 */
export type Cell = {
  readonly body: BodyModel;
  readonly loadout: Loadout;
  readonly skill: string;
  readonly value: string;
  readonly readings: readonly Reading[];
  readonly lookTrials?: number;
  readonly lookDraws?: number;
  readonly lookStrips?: Strips;
};

/** Whether a hand of `loadout` holds `held`. */
const holds = (loadout: Loadout, carried: Carried): boolean => loadout.left === carried || loadout.right === carried;

/** The Strike drill's subject for `action` with the striker holding `loadout`: none named for empty hands. */
const strikeSubject = (action: string, loadout: Loadout): string =>
  `${TABLE_MIND}/${action}${loadout.left === "empty" && loadout.right === "empty" ? "" : `@${loadoutKey(loadout)}`}`;

/**
 * **A skill**: its name, what its value is in words, whether a body holding a loadout does it
 * (`has`), and its readings there.
 */
type Skill = {
  readonly name: string;
  readonly value: string;
  readonly has: (body: BodyModel, loadout: Loadout) => boolean;
  readonly readings: (body: BodyModel, loadout: Loadout) => readonly Reading[];
  readonly lookTrials?: number;
  readonly lookDraws?: number;
  readonly lookStrips?: Strips;
};

/** The bodies with a run to read: the Warrior's Travel drill and the Rogue's Locomotion runs. */
const RUNNERS: readonly BodyModel[] = Object.freeze(["man", "woman"]);

/** What a blow's value is, in words. */
const BLOW = "the life each trial took from the target less the life it cost, a second of the action's cycle, "
  + "a fall adding a fall's price (10 s), a blow not begun worth 0";

/** What a move's value is, in words. */
const MOVE = "the seconds each trial lost against its orders, a trial ended down charged the rest of a fall's price (10 s)";

export const createTableCells = perContext((context: GameContext) => {
  const { STRIKE_CASES, strikesBy } = createStrikeCases(context);
  const { drillWaysUp } = createRising(context);
  const { LOCOMOTION_CASES } = createLocomotionCases(context);
  /** The bodies the Locomotion screen walks (its `every` protocol): where a walk has a cell. */
  const walkers = new Set<BodyModel>(LOCOMOTION_CASES.every!.conditions.map((condition) => condition.model));
  const { WAY_UP_CASES } = createWayUpCases(context);
  /** The bodies the way-up drill fells (its `standard` protocol): where a way up may have a cell. */
  const fallers = new Set<BodyModel>(WAY_UP_CASES.standard!.conditions.map((condition) => condition.model));
  const parts = context.catalog.partLookup;
  const techniqueOf = (way: TechniqueName) => parts.of("technique", { kind: way });

  /** Whether the way up `way` fits `body` holding `loadout`, a body its drill fells: where it has a cell. */
  const fits = (way: TechniqueName) => (body: BodyModel, loadout: Loadout): boolean => fallers.has(body) &&
    techniqueOf(way).fits(modelHolding(body, loadout), techniqueOf(way).defaults, parts) === null;

  /**
   * **A way up's skill** (the way-up drill): its own attempts on the body's falls holding the
   * loadout, shoved and from bouts, risen by the table's mind with it ranked first, so no other way
   * up runs in its place from a posture it begins from.
   */
  const wayUp = (way: TechniqueName): Skill => ({
    name: way,
    has: fits(way),
    readings: () => ["standard", "bouts"].map((protocol) => ({
      drill: "way-up",
      protocol,
      subject: `${TABLE_MIND}/${way}`,
      judge: "way-up" as const,
      byLoadout: true,
    })),
    value: `the seconds each attempt at ${techniqueOf(way).label.toLowerCase()} took to reach where it goes, `
      + `one that did not at ${ATTEMPT_CAP} s, `
      + "over the body's falls holding the loadout, shoved and from bouts, that reach a posture it begins from",
  });

  /** Whether the table's mind strikes by `action` on a body holding a loadout (`strikesBy`): where a blow has a cell. */
  const struck = (skill: string) => (model: BodyModel, carried: Loadout): boolean =>
    strikesBy({ mind: context.catalog.minds[TABLE_MIND]!.config, skill, model, carried, mark: null });

  /**
   * The Strike drill's protocol that throws `rung` from `body`: the rung's own, or its `-bodies`
   * for a body its own leaves out.
   */
  const strikeProtocol = (rung: string, body: BodyModel): string =>
    STRIKE_CASES[rung]!.conditions.some((condition) => condition.model === body) ? rung : `${rung}-bodies`;

  /** A strike rung's reading of `action` thrown from `body` holding `loadout`, its hit's `hit` beside its value. */
  const strikeRung = (rung: string, hit: HitFigure, action: string, body: BodyModel, loadout: Loadout): Reading =>
    ({ drill: "strike", protocol: strikeProtocol(rung, body), subject: strikeSubject(action, loadout), judge: "strike", hit });

  /**
   * A blow's rungs: the Strike drill's still and walk, a target that lets the blow happen. A cell
   * reads a skill on its own merit; what a blow brings against a foe fighting back is its
   * predictor's, fitted from forks of fights, and never in a cell.
   */
  const blowRungs = (action: string, hit: HitFigure, body: BodyModel, loadout: Loadout): readonly Reading[] =>
    ["still", "walk"].map((rung) => strikeRung(rung, hit, action, body, loadout));

  /** A cell for an optional strike checks and plays the same variation, independently of the default kit. */
  const swing = "low-kick/swing";
  /** **Every skill the table reads**, in the order it prints them. */
  const TABLE_SKILLS: readonly Skill[] = Object.freeze([
    ...drillWaysUp().map(wayUp),
    {
      name: "walk",
      has: (body) => walkers.has(body),
      readings: () => [{ drill: "locomotion", protocol: "every", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      value: `${MOVE}: the Locomotion screen's walks eight ways at paces up to the body's fastest each way, runs, turns and shoves, `
        + "its walks again in the gusts",
    },
    {
      name: "run",
      has: (body) => RUNNERS.includes(body),
      readings: body => body === "man"
        ? [{ drill: "travel", protocol: "eased-confirmation", subject: TABLE_MIND, judge: "orders", byLoadout: true }]
        : [{ drill: "locomotion", protocol: "run", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      value: `${MOVE}: Warrior, the Travel drill's forward, directional, steering, corner, reversal and stop orders, a run from a walk, `
        + "and places by a route with a corner and moved as it runs, held to the eased bar (nine tenths of the pace, "
        + "still within 3 s of the stop); Rogue, the Locomotion runs, the same three among them; calm and gusts, seeds 1 to 4",
    },
    {
      name: "balance",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "swerve", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      // Its falls are near 0.3 a trial: a look's 32 tell a halving at one error, all 128 at three.
      lookTrials: 128,
      // Three swerves at a walk held: spread over the whole trial, twelve frames showed three looks at him none of them.
      lookStrips: { spans: [{ from: "turn", after: 7, seconds: 1.5 }] },
      value: `${MOVE}: Warrior, the Travel drill's swerves: faced to his heading, a walk asked 60 degrees to one side of it and `
        + "then the other each half second, at 0.8 m/s, for 14 s, then a stop; calm and gusts, seeds 1 to 32",
    },
    {
      name: "turn",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "turn", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      lookTrials: 128,
      lookStrips: { of: { gusts: [false], way: [90, 180] }, spans: [{ from: "turn", seconds: 2 }] },
      value: `${MOVE}: Warrior, the Travel drill's turns: at a walk facing its way at 1 or 1.5 m/s, told at once to go and face `
        + "45, 90, 135 or 180 degrees to either side, then a stop, held to the eased bar (nine tenths of the pace, still within "
        + "3 s of the stop); calm and gusts, seeds 1 to 4",
    },
    {
      name: "ahead",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "ahead", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      // As many trials as the paces', a pace's 32 telling the pace it holds.
      lookTrials: 128,
      // A stride of a calm walk at its slowest pace and its fastest held, 0.5 and 1.6 m/s, held 6 s in: each walk the
      // cell holds, its beat steps at 0.5 and its quick ones at speed. At 1.2 and 1.6 alone a launch of push's beat
      // steps was looked at and its four strips held none of them.
      lookStrips: { of: { gusts: [false], pace: [0.5, 1.6] }, stride: { after: 7, frames: 8 } },
      value: `${MOVE}: Warrior, the Travel drill's walks ahead: from a stand, faced to his heading, the balance's own walk `
        + "asked straight ahead at 0.5, 1.2, 1.6 or 2 m/s, held 14 s, then a stop, held to the eased bar (nine tenths "
        + "of the pace, still within 3 s of the stop); calm and gusts, seeds 1 to 16, each its own heading",
    },
    {
      name: "dash",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "dash", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      // Each trial played five times, its start a micron apart (`LoneCase.nudge`): a run's falls are decided by its rounding,
      // 4 to 14 of its 32 down as its spring's time moved by 1e-8 s, so one play of each tells no change from another.
      lookDraws: 5,
      // Its start to the first second and its stop to the eased bar's still, each drawn whole beside the trial's own strip.
      lookStrips: { spans: [{ from: "start", seconds: 1 }, { from: "stop", seconds: 3 }] },
      value: `${MOVE}: Warrior, the Travel drill's dashes: from a stand, faced to his heading, the run asked straight ahead `
        + "at 4 m/s, held 14 s, then a stop, held to the eased bar (nine tenths of the pace, still within 3 s of the stop); "
        + "read for the seconds to 2, 3, 3.6 and 4 m/s, the ground covered by 1, 2 and 3 s and the seconds to still; calm "
        + "and gusts, seeds 1 to 16, each its own heading",
    },
    {
      name: "paces",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "paces", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      // A start, a stop and its twist each read alone, as many trials as the swerves.
      lookTrials: 128,
      value: `${MOVE}: Warrior, the Travel drill's paces: from a stand, faced to his heading, a walk asked ahead, back or to `
        + "either side at 0.4, 0.6, 0.8 or 1 m/s, held 14 s, then a stop, held to the eased bar (nine tenths of the pace, "
        + "still within 3 s of the stop); calm and gusts, seeds 1 to 4",
    },
    {
      name: "fight",
      has: (body) => body === "man",
      readings: () => [{ drill: "travel", protocol: "fight", subject: TABLE_MIND, judge: "orders", byLoadout: true }],
      // As many trials as the walks ahead'.
      lookTrials: 128,
      value: `${MOVE}: Warrior, the Travel drill's fight walks: faced to his heading, walks asked as a fight asks them, `
        + "for 14 s: the walks of the Warrior's own bouts, each its seconds, pace and way, in the gait his Mind asks a walk "
        + "so long with (his run most), after a stand as long as his, most too short for a step; then a stop; calm and "
        + "gusts, seeds 1 to 64, each its own heading",
    },
    {
      name: "punch",
      has: struck("straight-punch"),
      readings: (body, loadout) => blowRungs("straight-punch", "fist", body, loadout),
      value: `${BLOW}; the fist's speed over its last 0.1 m beside it`,
    },
    {
      name: "low-swing",
      has: (model, carried) => model === "man" && carried.left === "empty" && carried.right === "empty"
        && strikesBy({ mind: context.catalog.minds[TABLE_MIND]!.config, skill: "low-kick", model, carried, mark: "any", variation: swing }),
      readings: (body, loadout) => ["low", "low-lying"].map(rung => {
        const reading = strikeRung(rung, "foot", "low-kick", body, loadout);
        return { ...reading, subject: `${reading.subject}+${swing}` };
      }),
      value: `${BLOW} anywhere on a standing or fallen opponent`,
    },
    {
      name: "back-step",
      has: (body, loadout) => body === "man" && loadout.left === "empty" && loadout.right === "empty",
      readings: () => [{ drill: "back-step", protocol: "drilled", subject: TABLE_MIND, judge: "evade" }],
      value: "against an opponent walked in and ordered to punch, the subject ordered to step back as it comes within 1.05 m, "
        + "the life each trial lost to its punches; the share of them that left it out of reach beside it",
    },
    {
      name: "bite",
      has: struck("bite"),
      readings: (body, loadout) => [strikeRung("biting", "teeth", "bite", body, loadout)],
      value: `${BLOW}; the teeth's closing speed at the contact beside it`,
    },
    {
      name: "bonk",
      has: struck("bonk"),
      readings: (body, loadout) => ["bonk", "walk"].map((rung) => strikeRung(rung, "energy", "bonk", body, loadout)),
      value: `${BLOW}; the blow's energy on the head beside it`,
    },
    {
      name: "thrust",
      has: struck("sword-thrust"),
      readings: (body, loadout) => blowRungs("sword-thrust", "point", body, loadout),
      value: `${BLOW}; the point's closing speed at the contact beside it`,
    },
    {
      name: "buckler-cover",
      has: (_body, loadout) => holds(loadout, "buckler"),
      readings: () => [
        { drill: "cover", protocol: "club", subject: TABLE_MIND, judge: "cover", byLoadout: true },
        { drill: "cover", protocol: "sword", subject: TABLE_MIND, judge: "cover", byLoadout: true },
      ],
      value: "against a club and a sword on a rhythm, the life each trial lost to the opponent's blows; "
        + "the share the buckler met first beside it",
    },
  ] satisfies readonly Skill[]);

  /** **Every cell** of the table: body by loadout by skill, where the body holding the loadout does the skill (`Skill.has`). */
  const tableCells = (): readonly Cell[] => TABLE_BODIES.flatMap((body) => {
    const carried = TABLE_LOADOUTS.filter((loadout) => !isRefused(modelHoldingChecked(body, loadout)));
    return carried.flatMap((loadout) => TABLE_SKILLS
      .filter((skill) => skill.has(body, loadout))
      .map((skill): Cell => ({
        body,
        loadout,
        skill: skill.name,
        value: skill.value,
        readings: skill.readings(body, loadout),
        ...(skill.lookTrials === undefined ? {} : { lookTrials: skill.lookTrials }),
        ...(skill.lookDraws === undefined ? {} : { lookDraws: skill.lookDraws }),
        ...(skill.lookStrips === undefined ? {} : { lookStrips: skill.lookStrips }),
      })));
  });

  return { TABLE_SKILLS, tableCells };
});
