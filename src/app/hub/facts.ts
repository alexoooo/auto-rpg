/**
 * **The hub's record** (`hub/record.mjs`, written by `hub/server.mjs`): the facts of the ratings
 * workflow, each a whole fact. What is worked out from them is beside this file: the ratings
 * and the frontier (`ratings.ts`), and a skill task's state (`skill-task.ts`). Nothing here
 * reads their order:
 * - `tried`: a fighter proposed and played against `games`' opponents, `[won, drawn, lost]` each,
 *   and each of those `bouts` (a fact written before they were kept has none), or `refused` by
 *   the game;
 * - `compute`: a reading of a fighter's compute by `method`, its CPU time a second of a bout of it
 *   against itself over that of the no-op mind's on the same body, on the same machine; `noop`,
 *   the no-op's there, ms a second of the bout, each side's share;
 * - `lapses`: a fighter's bouts against others played again for what they show of how the bodies
 *   move and finish (`LapsesRead`); nothing of the ratings.
 * Ratings, their history and the frontier are fitted from every bout, and the hub page reads them.
 *
 * The skill workflow's facts, each of one task (`task`), its every fact written by the hub that
 * opened it (`hub`), so their times are one clock's:
 * - `skill-task`: a body's skill variation opened to be worked on, read on its table cell, and
 *   the bar it is held to where it was opened with one (`Bar`);
 * - `measured`: its look (`research/look.mjs`) at a commit, the code read (`code`, `codeKey`), as a
 *   `baseline` (the code as it stands) or of an agent's `change`; a look that could not play (a
 *   skill or cell not written yet) is `failed`, counting nothing;
 * - `changed`: an agent's one commit to it, and what it changed in words (`note`);
 * - `judged`: what the hub says of that change (`judge`): how it did against the code it changed
 *   where not better (`did`), and against the task's best code (`progress`); it is kept, the agent
 *   deciding whether to revert or change it on (facts before that, `kept` false, were the hub's reverts);
 * - `verdict`: whether a look (`look`, its folder: the skill's code, records and settings it is
 *   of) looks like the motion, and what its frames show (`note`), a no left to the agent to act on
 *   (`reverted` on facts from when the hub reverted it); one on a search's best (`candidate`) is on
 *   the look of its settings;
 * - `tuning`: one of the skill's searches (`research/skills/skill-search.mjs`) begun on the code kept, its
 *   progress kept in `out`, run within `hours`; `priced`: what its first reading cost
 *   (`seconds`), and the budget it runs in; `tuned`: how it ended (`stopped` where the hub ended
 *   it on its readings): its best confirmed against the record and looked at (`kept` "best",
 *   `look`), the record kept, or `failed`. A best looked at and said to
 *   look like the motion is written, and its record comes back as a change (`changed` by
 *   "search");
 * - `probed`: a look at the working tree as it stood (`code`, its key once committed whole; `files`
 *   not committed), judging nothing: its `look` and `count`, or why it `failed`;
 * - `ran`: one of its install runs (`INSTALL`, `hub/recipe.mjs`) on the code `code`, what it ran
 *   (`args`), the last of what it printed (`said`, the whole in `log`), and how it ended;
 * - `reopened`, `closed`: a task closed let go on, or ended (closed only once installed).
 */
import type { StudyFact } from "../../../hub/model.ts";
import type { Subject } from "../../evaluation/evaluation.ts";
import type { FeetMean, FeetMeasure } from "../../evaluation/feet.ts";
import { characterNamed, modelCharacter, modelHolding, NO_VARIATION, type BodyModel } from "../../core/bodies/models.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { Side } from "../../core/bodies/bilateral.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import { defaultMind, FIGHT_ENTRY, GAME, isKind, MINDS, modelRefusal, partLookup, partOf, skillsFor } from "../catalog.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { isOptionMind, optionsOf } from "../../minds/option/assembly/config.ts";
import { isPackage, packageOf, packageSettings, type PackageConfig } from "../../minds/package/controller.ts";
import { heldSettings } from "../../minds/package/settings.ts";
import { renamedMind } from "../../minds/catalog/renamed.ts";
import type { BlowReading } from "../../combat/rulebook.ts";
import { createFighterLinks, fighterSearch } from "../../game/fighter-link.ts";
import { skillsToday } from "../../game/skill-link.ts";

/**
 * What a fighter is made of: its mind a preset's id (`MINDS`) or the Mind's config itself, as the
 * game's Mind editor builds it (`namedMind`); its loadout `[left, right]`; and the foot it keeps ahead, absent where none is chosen.
 */
export interface Configuration {
  readonly body: string;
  readonly physique: Readonly<Record<string, number>>;
  readonly attributes: Readonly<Record<string, number>>;
  readonly loadout: readonly string[];
  readonly skills: readonly string[];
  readonly front?: Side;
  readonly mind: string | MindConfig;
}

/** A key's text for a value: its JSON with every object's keys sorted, so two configs equal but for their keys' order are one. */
export const canonicalText = (value: unknown): string => JSON.stringify(value, (_, v: unknown) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return v;
  return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
});

/** A Mind's config as a key (`canonicalText`), the Options it leaves to the game's own written in: two that play the same are one. */
export const mindKey = (mind: MindConfig): string =>
  canonicalText(isOptionMind(mind) ? { ...mind, options: optionsOf(mind, partLookup) } : mind);

/** The Mind configuration `c` plays: its preset's, or its own; null for a preset the game has not. */
export const mindOf = (c: Configuration): MindConfig | null =>
  typeof c.mind === "string" ? MINDS[c.mind]?.config ?? null : c.mind;

/**
 * **A Mind as a configuration names it**: the id of the preset whose config it is (its keys in any
 * order), else the config itself, as a link writes one (`mindText`); so a config moved back to a
 * preset's is that preset's fighter.
 */
export function namedMind(mind: string | MindConfig): string | MindConfig {
  if (typeof mind === "string") return mind;
  const text = canonicalText(mind);
  return Object.keys(MINDS).find((id) => canonicalText(MINDS[id]!.config) === text) ?? mind;
}

/** The AI from a file that `c` plays; null where its Mind is the game's own. */
function packageIn(c: Configuration): PackageConfig | null {
  const mind = mindOf(c);
  return mind && isPackage(mind) ? mind : null;
}

/** Whether `c` plays an AI from a file that this machine has not got, which is no fault of the fighter's. */
export function lacksFile(c: Configuration): boolean {
  const mind = packageIn(c);
  return mind !== null && packageOf(mind.file) === null;
}

/**
 * Why nothing that reads what a Mind decides, or sets its parts, takes `c`, or null: an AI from a file shows neither.
 */
export const sealedRefusal = (c: Configuration): string | null =>
  packageIn(c) && "an AI from a file does not show what it decides, or its parts";

/**
 * **`c` as it is recorded**: one playing an AI from a file holds no skills of the game's, and of its settings only those the AI
 * offers and it changes, so that one fighter has one name. Any other is as it was.
 */
export function asRecorded(c: Configuration): Configuration {
  const mind = packageIn(c);
  if (!mind) return c;
  const held: PackageConfig = { ...mind, settings: heldSettings(packageSettings(bodyHolding(c), mind), mind.settings ?? {}) };
  return { ...c, skills: [], mind: held };
}

/** Whether `value` is a configuration (`Configuration`): a body, its skills and a mind. */
const isConfiguration = (value: unknown): value is Configuration =>
  !!value && typeof value === "object" && !Array.isArray(value) && "body" in value && "skills" in value && "mind" in value;

/** `value` with every string and key that `ids` names replaced by its id there; `value` itself where none is. */
export function renamedIds<V>(value: V, ids: ReadonlyMap<string, string>): V {
  if (ids.size === 0) return value;
  const walk = (one: unknown): unknown => {
    if (typeof one === "string") return ids.get(one) ?? one;
    if (Array.isArray(one)) {
      const items = one.map(walk);
      return items.some((item, k) => item !== one[k]) ? items : one;
    }
    if (!one || typeof one !== "object") return one;
    let changed = false;
    const entries = Object.entries(one).map(([key, inner]) => {
      const named = ids.get(key) ?? key;
      const walked = walk(inner);
      if (named !== key || walked !== inner) changed = true;
      return [named, walked] as const;
    });
    return changed ? Object.fromEntries(entries) : one;
  };
  return walk(value) as V;
}

/**
 * **What `value` (the record's facts, a state kept beside them) says under today's names**: each
 * configuration in it with its Mind's settings and its skills named as today (`renamedMind`, `skillsToday`), and each fighter's
 * id that renaming moved (`idOf` of the configuration as written, and as renamed) replaced by its
 * new one wherever it is named (`renamedIds`: a fact's fighter, its games' opponents, a bout's).
 * A fighter's id is its configuration's hash, so one written under the old names is the same
 * fighter, with its bouts, under the new. The ids it moved come back, for what is read later.
 */
export function renamedRecord<V>(
  value: V, idOf: (c: Configuration) => string,
): { readonly value: V; readonly ids: ReadonlyMap<string, string> } {
  const ids = new Map<string, string>();
  const configurations = (one: unknown): unknown => {
    if (isConfiguration(one)) {
      const mind = renamedMind(one.mind);
      const skills = skillsToday(one.skills);
      if (mind === one.mind && skills === one.skills) return one;
      const renamed = { ...one, mind, skills };
      ids.set(idOf(one), idOf(renamed));
      return renamed;
    }
    if (Array.isArray(one)) {
      const items = one.map(configurations);
      return items.some((item, k) => item !== one[k]) ? items : one;
    }
    if (!one || typeof one !== "object") return one;
    let changed = false;
    const entries = Object.entries(one).map(([key, inner]) => {
      const walked = configurations(inner);
      if (walked !== inner) changed = true;
      return [key, walked] as const;
    });
    return changed ? Object.fromEntries(entries) : one;
  };
  return { value: renamedIds(configurations(value) as V, ids), ids };
}

export interface Tried {
  readonly type: "tried";
  readonly at: string;
  readonly by: string;
  readonly commit: string;
  readonly fighter: string;
  readonly configuration: Configuration;
  readonly games?: Readonly<Record<string, readonly [number, number, number]>>;
  /**
   * Each bout behind `games`, the Arena's to play again (`boutSearch`): written with the fact, and
   * kept apart from it in the record (`hub/record.mjs`), read by `boutsOf`.
   */
  readonly bouts?: readonly Bout[];
  /** The opponents not played, the game refusing them on this code, with why (`hub/play.mjs`). */
  readonly skipped?: Readonly<Record<string, string>>;
  readonly refused?: string;
}

/**
 * One bout of a fighter tried: against whom, `gap` m apart, on which side, and how it ended for the
 * fighter, at what time of the bout, s.
 */
export interface Bout {
  readonly opponent: string;
  readonly gap: number;
  readonly left: boolean;
  readonly outcome: "won" | "drawn" | "lost";
  /** The verdict's ending (`Verdict.ending`). */
  readonly ending: string;
  readonly time: number;
  /** Its life less its opponent's at the verdict, each a share of a full life; a bout played before it was read has none. */
  readonly margin?: number;
  /**
   * What the bout showed of each side but who won (`hub/lapses.mjs`): the fighter's, then its
   * opponent's. A bout played before they were read has none.
   */
  readonly lapses?: readonly [Lapses, Lapses];
}

/**
 * **One side's lapses in a bout** (`watchLapses`, `hub/lapses.mjs`), times in seconds of the bout. Of a side playing an AI from a
 * file, its strikes, its balance and its feet are left out, and what it was doing where it does not say.
 */
interface Lapses {
  /**
   * Each time it went down: when; whether a touch of the other body came in the second before; what
   * its Mind was running before it; how far apart the two bodies were, m; and how many times what
   * its Mind ran changed in the two seconds before (none on a bout read before that was). A body
   * down again within a second and a half of being down has not risen, and is no new fall.
   */
  readonly falls: readonly Fall[];
  /**
   * Each spell it lay: from when to when, and how long after it went down the first blow that
   * wounded it lying came, null where none did.
   */
  readonly lay: readonly (readonly [from: number, to: number, hit: number | null])[];
  /**
   * The blows that wounded it while it stood and the share of its full life they took, then the
   * same while it lay; none on a bout read before they were.
   */
  readonly wounds?: readonly [standing: number, standingLife: number, lying: number, lyingLife: number];
  /**
   * The strikes it began at its foe standing and at its foe lying, then the share of the foe's full
   * life the blows took that landed while a strike of its ran, at each; none on a bout read before
   * they were.
   */
  readonly strikes?: readonly [standing: number, lying: number, standingLife: number, lyingLife: number];
  /**
   * Each live strike, including one still running at the verdict. Absent from older readings.
   * The foe's posture is from the first step the strike was seen running.
   * Each change gives the time at the end of its first step and the first index in this side's
   * `touches` it covers. Its range ends before the next change or ending, or runs to the last
   * touch when unfinished. A change in a hand's commit also gives how the hand stood (`handAt`,
   * `hub/lapses.mjs`) and where the foe's arms were (`armsAt`), and `met` how it stood as it
   * first met the foe, before the touch; `apart`, how far apart the two centres were on that first
   * step, m; and `sent`, the foe's segment it was sent at on the first step of its commit (`sentAt`,
   * `hub/lapses.mjs`); all absent from older readings. An ending also indexes
   * `ends`. A refusal never ran and has only an end.
   */
  readonly strikePhases?: readonly (readonly [
    id: number, action: string, limb: string, lying: boolean,
    changes: readonly (readonly [time: number, touch: number, phase: string, stage: string,
      hand?: readonly number[] | null, arms?: readonly number[] | null])[],
    ending: readonly [time: number, touch: number, end: number] | null,
    met?: readonly number[] | null, apart?: number,
    sent?: string | null,
  ])[];
  /** The seconds its foe was down, by what it did then: `down` itself, or its Mind's kind of course. */
  readonly beside?: Readonly<Record<string, number>>;
  /**
   * Each strike it ended (an action aimed at a body): when it began, s, the action, the limb, how
   * it ended, whether it committed, the share of the foe's full life the blows took while it ran,
   * and whether the foe was down as it began; none on a bout read before they were.
   */
  readonly ends?: readonly StrikeEnd[];
  /** How many times what its Mind ran changed while it was up, and the seconds it was up; none on a bout read before they were. */
  readonly picks?: readonly [changes: number, seconds: number];
  /**
   * The seconds it travelled on its feet, by the way it went against the way its pelvis faced; and,
   * of those backward, the seconds its foe was behind it.
   */
  readonly went: readonly [forward: number, sideways: number, backward: number, backToFoe: number];
  /**
   * Each stretch it went backward: from when to when, whether its foe was behind it for most of it,
   * and what its Mind was running as it began.
   */
  readonly backs: readonly (readonly [from: number, to: number, foeBehind: boolean, doing: string | null])[];
  /**
   * Each stretch it stood sunk while up (`TALL`, `hub/lapses.mjs`): from when to when it stood tall
   * again (null, it went down first or the bout ended), how far under its height at most, m, and
   * what its Mind was running as it began, and as it began its feet's span, its centre off the line
   * between them and its mean distance from them, m (`overFeet`; none in a bout read before it was kept).
   */
  readonly sinks?: readonly (readonly [
    from: number, to: number | null, under: number, doing: string | null, span?: number | null, off?: number | null, reach?: number | null,
  ])[];
  /** Its seconds up by how far under its height it stood, m, each bin `STANCE` from its key (none in a bout read before it was kept). */
  readonly stance?: Readonly<Record<string, number>>;
  /**
   * Every closing touch it was in (`Duel.blows`): when, an impact or a load, its segment and the
   * other's, the share of its full life it took, whether its strike and its foe's ran, and the
   * impact's energy, J, or the load's impulse, N s (none in a bout read before it was kept).
   */
  readonly touches?: readonly (readonly [
    time: number, kind: string, segment: string, other: string | null, life: number, striking: boolean | null, foeStriking: boolean | null,
    push: number,
  ])[];
  /**
   * Every `CLOSING` seconds of the bout's first `OPENING` (`hub/lapses.mjs`): how far apart the
   * two centres were, m, and how far it had gone toward its foe itself, m (none in a bout read
   * before it was kept).
   */
  readonly closing?: readonly (readonly [time: number, apart: number, toward: number])[];
  /**
   * How many times a foot of its balance met the ground while it was up, and each that slid along it
   * while the ground bore it: when it met the ground, which foot, how far it slid at the most, m,
   * how long the ground bore it, s, where its balance was in its step, how far from its aim it met
   * the ground where it was the balance's own step's (m, else null), and what its Mind was running;
   * none on a bout read before they were.
   */
  readonly landings?: readonly [landings: number, slid: readonly Slide[]];
}

/** A fall in a bout (`Lapses.falls`). */
type Fall = readonly [
  time: number, touched: boolean, doing: string | null, apart: number, picks?: number | null,
  lastTall?: number | null, lastUpright?: number | null,
];

/** A strike ended in a bout (`Lapses.ends`). */
type StrikeEnd = readonly [
  began: number, action: string, limb: string, how: string, committed: boolean, life: number, lying: boolean,
  stood?: readonly [stagger: number, width: number, height: number] | null,
];

/** A foot of the balance that slid along the ground while it bore the body (`Lapses.landings`). */
type Slide = readonly [
  time: number, foot: string, slid: number, seconds: number, phase: string, fromAim: number | null, doing: string | null,
];

/**
 * **A fighter's bouts played for their lapses**, against the opponents its `bouts` name
 * (`POST /lapses`, `hub/server.mjs`). It makes no fighter of the record and nothing of the
 * ratings reads it: its fighter and opponents may be none of the record's (the Arena's own
 * Warrior), so it keeps each one's configuration by its id. Its bouts, each with every swing's row,
 * are megabytes a reading: they are kept apart from it in the record (`hub/record.mjs`), read by
 * `boutsOf`, and the fact keeps how many and what they read against each opponent.
 */
export interface LapsesRead extends Checked {
  readonly type: "lapses";
  readonly at: string;
  readonly by: string;
  /** The commit they were played on; the code they played (`hub/play.mjs`'s, `worktreeKey`), and its files not committed. */
  readonly commit: string;
  readonly code?: string;
  readonly changed?: readonly string[];
  readonly fighter: string;
  readonly configurations: Readonly<Record<string, Configuration>>;
  readonly opponents: readonly string[];
  /**
   * How many gaps its bouts started at (null, the league's), each moved by `dither`, m (`DITHERS`,
   * `hub/lapses.mjs`); none on a reading before they were kept.
   */
  readonly starts?: number | null;
  readonly dither?: number;
  /** What its weapons' blows were read from, where not as the Arena's own (`Rulebook.reads`). */
  readonly reads?: BlowReading;
  /** The fighter it is read beside and the main tree's code of those plays (`POST /lapses`'s `beside`): a set read against three. */
  readonly beside?: { readonly fighter: string; readonly code: string };
  /** The commit whose play these bouts are, where `checked` of them played on this code came out the same (`hub/play.mjs`). */
  readonly same?: { readonly commit: string; readonly checked: number };
  /** How long they took to play, s. */
  readonly seconds?: number;
  /** How many bouts it holds. */
  readonly count: number;
  /** What the bouts against each opponent read together (`lapsesRead`, `hub/lapses.mjs`), by opponent. */
  readonly read: Readonly<Record<string, unknown>>;
  /** The bouts, written with the fact and kept apart from it. */
  readonly bouts?: readonly Bout[];
}

/**
 * A moment kept (`MomentsKept`): its save's file, the bout it was kept from (its opponent, gap and
 * the fighter's side), when it was saved and the step it was kept before, s.
 */
export interface Moment {
  readonly file: string;
  readonly opponent: string;
  readonly gap: number;
  readonly left: boolean;
  readonly time: number;
  /** The kind of moment (`MOMENT_KINDS`, `src/evaluation/feet.ts`) and its row's time, s: a step's lift, a fall's start. */
  readonly kind: string;
  readonly lift: number;
}

/**
 * **A set of moments kept** (`POST /moments`, `hub/moments.mjs`): a fighter's bouts against its
 * opponents played, each saved a second before each of the fighter's own steps of `kinds`, the
 * saves under `.cache/hub/moments/<set>/`: a drill made of a fault, played by `Drilled`.
 */
export interface MomentsKept {
  readonly type: "moments";
  readonly at: string;
  readonly by: string;
  /** The commit they were kept on, and the code a drill of them plays (`worktreeKey`): a drill on it plays each as its bout went on. */
  readonly commit: string;
  readonly code: string;
  readonly fighter: string;
  readonly configurations: Readonly<Record<string, Configuration>>;
  readonly opponents: readonly string[];
  readonly starts: number | null;
  readonly kinds: readonly string[];
  readonly set: string;
  /** How many bouts were played for them. */
  readonly played: number;
  readonly moments: readonly Moment[];
}

/** What a moment played on said (`readMoment`, `hub/moments.mjs`). */
export interface MomentRead {
  /**
   * Its fighter's first fall, s after the save, whether a blow or a clash came before it, and how
   * long before it it last stood tall and upright (`TALL`, `UPRIGHT`), s; null, none.
   */
  readonly fell: readonly [time: number, touched: boolean, lastTall?: number | null, lastUpright?: number | null] | null;
  /** Its feet's landings that were stubs (`STUB`). */
  readonly stubs?: number;
  /** Of each kind of step, its steps and those that began a run to a fall. */
  readonly kinds: Readonly<Record<string, readonly [number, number]>>;
  /** The least and most the capture point was left from the sole its ordinary steps set down, m; null, none. */
  readonly captured: readonly [number, number] | null;
  /**
   * Each of its steps of a kind: its kind, its lift, s from the save, and where it was aimed, landed,
   * left the capture point, the pendulum foresaw it, its plan put it and it would have landed
   * unreached, m, its whole time as it last stood and how long after its lift it first shortened, s;
   * whose it was, how long it took, s, where it was aimed at its middle and just before its end, and
   * how far it landed short of its last aim along its way and off it, m, and as it began how far its
   * capture point lay past where a catch steps and whether a walk's pace reached (`Lift`; older
   * drills, fewer).
   */
  readonly steps?: readonly (readonly [
    string, number, number, number, number | null, number, number | null, (number | null)?, number?, (number | null)?,
    (string | null)?, number?, number?, number?, number?, number?, (number | null)?, (boolean | null)?,
  ])[];
  /** How many of its own steps landed sooner (`BalanceTuning.sooner`). */
  readonly sooner?: number;
  /** Each of its own steps' lift, s from the save: where two playings of the moment part. */
  readonly lifts?: readonly number[];
}

/**
 * **A drill of a set of moments** (`POST /drills`): each played on from its save, on the code
 * `code` (`changed` its files not committed), `configuration` in its fighter's place.
 */
export interface Drilled {
  readonly type: "drilled";
  readonly at: string;
  readonly by: string;
  readonly commit: string;
  readonly code: string;
  readonly changed?: readonly string[];
  readonly set: string;
  readonly fighter: string;
  readonly configuration: Configuration;
  /** How long each moment was played on, s (older drills; now each its own, `playedFor`). */
  readonly seconds?: number;
  /** What it read (`drillRead`, `hub/drills.mjs`), and each moment's, in the set's order. */
  readonly read: Readonly<Record<string, unknown>>;
  readonly played?: readonly MomentRead[];
  /**
   * A set's null: the velocity each draw gave the kept fighter, m/s, and when (as it loaded, or as
   * its kept step lifted); and each draw's playing, in its place.
   */
  readonly nudge?: number | readonly [number, "load" | "step" | "landing" | number];
  readonly draws?: readonly (readonly MomentRead[])[];
}

/** A mind as an Arena link carries it whole. */
const { writeFighter } = createFighterLinks({ catalog: GAME, defaultMind, modelRefusal });

/** Why no hub bout takes `mind`, or null: it holds a research `tuning`, and a link carries none, so its bouts could not be played again. */
export const tuningRefusal = (mind: MindConfig): string | null =>
  canonicalText(GAME.withoutTuning(mind)) === canonicalText(mind) ? null : "a research tuning, which an Arena link does not carry";

/**
 * Why the game refuses a fighter in a hub bout, or null: a mind of its own must be a tree rooted in
 * a mind, with no research `tuning` (`tuningRefusal`).
 */
export function boutRefusal(c: Configuration): string | null {
  if (Object.keys(c.physique).length) return "a physique is not playable in a bout yet";
  const mind = mindOf(c);
  if (!mind) return `no mind preset called ${c.mind}`;
  if (!isKind(mind.kind) || partOf(mind).role !== "mind") return `no kind of mind called ${JSON.stringify(mind.kind)}`;
  const tuned = tuningRefusal(mind);
  if (tuned) return tuned;
  const loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const { attributes, skills, front } = c;
  return modelRefusal({ model: c.body as BodyModel, loadout, attributes, skills, front }, mind, FIGHT_ENTRY);
}

/**
 * **A bout of two fighters as an Arena link**: `left` and `right`, `gap` m apart, each its body's
 * character under its mind, holding its loadout, with its attributes and skills (`writeFighter`). A preset is named;
 * a mind of its own is carried whole, its side's control left to its body's default. The hub plays the
 * recipe the Arena reads from it (`recipeOf`, `hub/play.mjs`), so the link plays the bout the hub played.
 * Throws for a mind it would not carry whole (`tuningRefusal`), which would play as another. `reads` is what its weapons'
 * blows are read from (`readReads`), where that is not the Arena's own.
 */
export function boutSearch(left: Configuration, right: Configuration, gap: number, reads?: BlowReading): string {
  const query = new URLSearchParams({ play: "arena", gap: String(gap), ...reads ? { reads } : {} });
  for (const [side, c] of [["left", left], ["right", right]] as const) {
    const refused = typeof c.mind === "string" ? null : tuningRefusal(c.mind);
    if (refused) throw new Error(refused);
    writeFighter(query, side, {
      character: modelCharacter(c.body as BodyModel), attributes: c.attributes, skills: c.skills, front: c.front, appearance: "default",
      loadout: { left: c.loadout[0], right: c.loadout[1] } as Loadout, ...typeof c.mind === "string"
        ? { control: c.mind, mind: null } : { control: null, mind: c.mind },
    });
  }
  return fighterSearch(query);
}

/** A fighter's body holding its loadout, with the front foot it chose: what the skills it is offered are read of (`skillsFor`). */
export function bodyHolding({ body, loadout, front }: Pick<Configuration, "body" | "loadout" | "front">): BodySpec {
  const spec = modelHolding(body as BodyModel, { left: loadout[0], right: loadout[1] } as Loadout);
  return front ? { ...spec, front } : spec;
}

/**
 * **What `c`'s character holds in place of its body's own** (`Subject.variations`): every variation
 * of each skill whose variations differ from its character's, among those its body holding its
 * loadout is offered (`skillsFor`, as `describe` reads them). An absent default is `skill/-`.
 * Null for an unavailable choice.
 */
export function variationsOf(c: Configuration): string[] | null {
  const model = c.body as BodyModel;
  const offered = new Set(skillsFor(bodyHolding(c)).flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`)));
  const own = characterNamed(modelCharacter(model)).skills;
  const skillOf = (name: string) => name.slice(0, name.indexOf("/"));
  const variations = (list: readonly string[], skill: string) => list.filter((name) => skillOf(name) === skill).sort().join(",");
  const held = new Set(c.skills.map(skillOf));
  const differ = [...held].filter((skill) => variations(c.skills, skill) !== variations(own, skill));
  const chosen = c.skills.filter((name) => differ.includes(skillOf(name)));
  if (chosen.some(name => !offered.has(name))) return null;
  const defaults = new Set(own.filter(name => offered.has(name)).map(skillOf));
  for (const skill of defaults) if (!held.has(skill)) chosen.push(`${skill}/${NO_VARIATION}`);
  return chosen;
}

/**
 * **A fighter as a subject of the tournament's cases**, which the bank plays and the forks and
 * their reading name (`research/minds/entrants.mjs`): one on a preset by its name
 * (`mind/body/left,right`, each `+skill/variation` its character holds, `variedSubjects`); one
 * with a mind or attributes of its own whole, `id` the mind's part of its name. Null for a physique
 * or a front foot set, which no subject says, an unavailable choice, or an AI from a file (`sealedRefusal`).
 */
export function entrantOf(c: Configuration, id: string): string | Subject | null {
  const variations = variationsOf(c);
  if (Object.keys(c.physique).length || c.front !== undefined || !variations || sealedRefusal(c)) return null;
  const at = `${c.body}/${c.loadout.join(",")}`;
  if (typeof c.mind === "string" && !Object.keys(c.attributes).length) {
    return `${c.mind}/${at}${variations.map((name) => `+${name}`).join("")}`;
  }
  const loadout = { left: c.loadout[0], right: c.loadout[1] };
  return {
    id: `${id}/${at}`,
    label: id,
    models: [c.body as BodyModel],
    value: { mind: mindOf(c)!, model: c.body, loadout },
    character: c.attributes,
    variations,
  };
}

interface ComputeReading {
  readonly type: "compute";
  readonly at: string;
  readonly fighter: string;
  readonly compute: number;
  /**
   * What each bout of the reading read alone, in the order played (`hub/play.mjs`), the first not counted
   * (`warmTurns`); a reading without them is of one.
   */
  readonly turns?: readonly number[];
  /** How far its bouts started from the gaps a first reading plays, m (`computeDither`); none, those gaps. */
  readonly dither?: number;
  readonly noop?: number;
  readonly method: string;
}

/**
 * **A bar a skill task is held to**, fixed as it opens, in the words of the one who set it
 * (`SkillTask.note`): its fighters holding the skill beat `against`, a fighter of the record, within `within` s of
 * the bout in at least `share` of their bouts against it. Its opponent is on the task's panel
 * (`strongest`), so each change is read in fights against it and its finish plays it; the finish
 * reads the bar from those bouts (`BarReading`) and is met only where it is.
 */
export interface Bar {
  readonly against: string;
  readonly within: number;
  readonly share: number;
}

/**
 * **A bar read on a finish's bouts**: of its fighters' `bouts` against the bar's opponent holding
 * the skill, those `won` within its seconds; their bases' beside them (`baseBouts`, `baseWon`:
 * the same fighters without it, none where they were not played against it); and whether the
 * holders' share meets it.
 */
export interface BarReading extends Bar {
  readonly bouts: number;
  readonly won: number;
  readonly baseBouts: number;
  readonly baseWon: number;
  readonly met: boolean;
}

export interface SkillTask {
  readonly type: "skill-task";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly hub: string;
  readonly body: string;
  readonly variation: string;
  readonly cell: string;
  /** What its fighters hold, the left hand and the right, where it was opened with that; none, empty hands. */
  readonly loadout?: readonly [string, string];
  /**
   * The fighters it is judged on and against, fixed as it opened (`strongest`), the strongest
   * first; drawn again since (`Drawn`), those. One opened before a task had them has none: it has
   * nothing to be read against, and is as closed (`skillTasks`).
   */
  readonly panel?: readonly string[];
  /** The bar it is held to, fixed as it opened, where it was opened with one. */
  readonly bar?: Bar;
  /** Maximum mean falls with nothing touching per holder bout, fixed at opening where given. */
  readonly maxUntouched?: number;
  /** A repair to an installed variation, judged on its holder's paired bouts. */
  readonly regression?: Regression;
  /** A way up measured on paired falls. */
  readonly rising?: Rising;
  /** What its skill may cost in fights for how it moves, a bout, where one was set (`Trade`). */
  readonly trade?: number;
  /**
   * The variations its bodies have beside its own on its cell, each of another skill, where they
   * were set (`Accompanying`): balance's walk.
   */
  readonly with?: readonly string[];
  /**
   * What whoever asked for the skill asked of it, in their own words, one sentence each (`Required`
   * adds to them); a task opened before they were asked for has none.
   */
  readonly requirements?: readonly string[];
  /** Who asked its bar or fall limit and on whose word, in their words. */
  readonly note?: string;
  /**
   * The readings of the feet it is judged on, where it was opened to be (`FEET`,
   * `src/evaluation/feet.ts`): a change is better where one of them moved the better way by more than
   * twice its error, and worse where one, or its falls, moved the worse way so, or its fights read worse
   * (`judge`).
   */
  readonly feet?: readonly FeetMeasure[];
  /** When its time is up, fixed as it opened or was opened again (`hub/clock.mjs`); a task opened before tasks had clocks has none. */
  readonly due?: string;
  /** What its skill is worth and what fails of it, where it was opened while both were asked. */
  readonly worth?: Worth;
  readonly cause?: Cause;
  /** The machine hours it might spend, where it was opened while a task was held to those. */
  readonly hours?: number;
  /** The stopped task on the same skill it takes over. */
  readonly follows?: string;
}

/**
 * **What a task's skill is worth to the goal it serves**: how much the goal gained with the skill faked, or
 * (`atMost`) all that its failures cost the goal, in the goal's own `unit`; and the reading that says so (`from`).
 */
export interface Worth {
  readonly goal: string;
  readonly gained: number;
  readonly unit: string;
  readonly atMost?: true;
  readonly from: string;
}

/** **What fails, counted**: `count` of the `of` failures looked at in the readings `from` come of `what`. */
export interface Cause {
  readonly what: string;
  readonly count: number;
  readonly of: number;
  readonly from: readonly string[];
}

/**
 * **A set of crypt runs read** (`POST /tasks/rootbound`), named by its log (`set`): the fighter, the changes on in half its
 * starts each, and what each brought (`readMixed`, `hub/mixed.mjs`).
 */
export interface CryptRead extends Checked {
  readonly type: "crypt";
  readonly at: string;
  readonly by: string;
  readonly commit: string;
  readonly set: string;
  readonly asked: Readonly<Record<string, unknown>>;
  readonly read: Readonly<Record<string, unknown>>;
  /** How long it took to play, s, where every start of it was played. */
  readonly seconds?: number;
}

/**
 * **A plain fault mended, opened to be applied** (`hub/fix.mjs`): what is `broken`, the `commit` that mends it as a setting, the `test`
 * that fails without it, and its `checks`: of each play that decides it, its route (`play`) and what that route is asked. Older
 * records have one, as `check`.
 */
export interface FixOpened {
  readonly type: "fix";
  readonly id: string;
  readonly at: string;
  readonly by: string;
  readonly broken: string;
  readonly commit: string;
  readonly test: string;
  readonly checks?: readonly FixCheck[];
  readonly check?: FixCheck;
}

/** One play that decides a fix: its route, and what that route is asked. */
export type FixCheck = Readonly<Record<string, unknown>> & { readonly play: string };

/** That `commit` made the mend of `fix` the only code. */
export interface FixApplied {
  readonly type: "applied";
  readonly at: string;
  readonly by: string;
  readonly fix: string;
  readonly commit: string;
}

/** That `fix` was closed as not done, and `why`. */
export interface FixDropped {
  readonly type: "dropped";
  readonly at: string;
  readonly by: string;
  readonly fix: string;
  readonly why: string;
}

/** **What happened in the study `study`** (`hub/studies.ts`): `fact`, and `by` whom, the hub's own being what it played and decided. */
export interface StudyEvent {
  readonly type: "study";
  readonly at: string;
  readonly by: string;
  readonly study: string;
  readonly fact: StudyFact;
}

/** What a play that was a fix's check says of it: the `fix`, and the figures it read surely `worse`, each as said. */
interface Checked {
  readonly fix?: string;
  readonly worse?: readonly string[];
}

/**
 * **What a task's skill may cost in fights for how it moves**, set by `POST
 * /tasks/<id>/trade` (the skill recipe says on whose word): its mirror, trial and fight gate are met where it scores no worse than
 * `cost` a bout under the fighter without it by more than twice its error; and its finish only
 * where, beside that, its holders fell with nothing touching and stubbed less than their bases by
 * more than twice the error of the difference, and a look of the code as it stands says it looks
 * like the motion.
 */
export interface Trade {
  readonly type: "trade";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly cost: number;
  /** On whose word, in their words. */
  readonly note?: string;
}

/**
 * A skill task's panel drawn again, as a task opened then would have it (`strongest`), at the
 * owner's word: what it was read against before (`was`) is not what it is read against after, so
 * its code is measured again and its trial and finish run again (`readNow`).
 */
export interface Drawn {
  readonly type: "panel";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly panel: readonly string[];
  readonly was: readonly string[];
  /** Who asked it and on whose word, in their words, where it was not asked on the page. */
  readonly note?: string;
}

/**
 * **The variations a skill task's bodies have beside its own** on its cell (`with`, each of another
 * skill; none, its cell's own), set by `POST /tasks/<id>/with`: balance read on a walk its cell
 * does not hold (on `walk/staggered`). A look
 * with other variations is another look, so its code is measured again (`accompaniedNow`); its
 * fighters have its variation alone, so its fights stand.
 */
export interface Accompanying {
  readonly type: "with";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly with: readonly string[];
  /** On whose word, in their words. */
  readonly note?: string;
}

/** A look's numbers of each way its trials came out, by outcome and then by name. */
type ByOutcome = Readonly<Record<string, Readonly<Record<string, number>>>>;

/**
 * **What one reading of a skill said of a change**: how far it moved from the code changed to the
 * change (`moved`, higher the better) and that move's error (`se`).
 */
export interface Said {
  readonly level: string;
  readonly moved: number;
  readonly se: number;
  /** Over how many trials both codes played, where it was read trial by trial. */
  readonly trials?: number;
}

/**
 * What a look counts on a skill's cell: its trials, those passed and those down, and the mean
 * value a trial, with, where the look says, what each outcome's trials traded (`trades`: the life
 * dealt and taken, hp, and the cycle, s) and how the blows that touched the mark met it (`hits`:
 * how many, and the mean of each number its drill reads at contact); where the skill runs a
 * learned actor, these are of its authored part, its actor off, and the same trials with its
 * actor are counted beside them (`actor`). They are shown, and decide nothing of a change
 * (`judge`).
 */
export interface Count {
  readonly trials: number;
  readonly passed: number;
  readonly down: number;
  readonly value: number | null;
  readonly trades?: ByOutcome;
  readonly hits?: ByOutcome;
  /** Where its actor's feet went over its trials (`feetOver`, `src/evaluation/feet.ts`), where its look read them. */
  readonly feet?: Readonly<Record<FeetMeasure, FeetMean | null>>;
  readonly actor?: Count;
}

/**
 * **How one reading of the feet moved** from the code a change is set beside, trial by trial over
 * the trials both codes read it in (`feetSaid`, `hub/skill.mjs`): the mean change, its error and
 * over how many trials. Which way is better is the reading's (`FEET`).
 */
export interface FeetSaid {
  readonly name: FeetMeasure;
  readonly moved: number;
  readonly se: number;
  readonly trials: number;
}

/** A skill's cell: the table's trials of it, what its look plays and draws. */
export const CELL = "its cell";

export interface Measured extends Count {
  readonly type: "measured";
  readonly at: string;
  readonly task: string;
  readonly of: "baseline" | "change";
  readonly commit: string;
  readonly code: string;
  readonly look: string | null;
  readonly from?: string;
  readonly failed?: string;
  /** How many seconds the hub took to measure it, where it timed it. */
  readonly seconds?: number;
  /** What the skill does in fights as the code stands (`research/skills/fight-reading.mjs`), or why it was not read. */
  readonly fights?: FightReading;
  /**
   * A change's: how its cell's trials and its fights' first runs moved from its baseline's, trial
   * by trial over those both codes played (`drillSaid`, `hub/skill.mjs`), where both kept each
   * trial's value.
   */
  readonly drill?: readonly Said[];
  /** A change's: how its feet moved from its baseline's, trial by trial, where both looks read them. */
  readonly footing?: readonly FeetSaid[];
  /** A baseline measured again as the referee's files it moved past (`REFEREE`): the measuring changed, nothing judged. */
  readonly measuring?: readonly string[];
}

/**
 * How many seconds of a fight from a skill's Option its reading reads (`fork-bank.mjs --horizon`).
 * It must be long enough for a walk to the skill's window and the blow after it. At 3 s the low
 * kick's forks that began it saw its foot land in 57 of 853 against five fighters, and in none of
 * 165 against one, so the reading judged walks, not kicks.
 */
export const FIGHT_HORIZON = 6;

/**
 * A skill read in fights: at `read` fight states where it is on offer, how far ahead its side's bar
 * was of its foe's `horizon` s on with the Mind holding it (`value`), against with the Mind not
 * holding it (`without`), their gap and its standard error, and the shares of states where holding
 * it changed the fight (`moved`) and changed it for the better (`beats`); each state's value is kept
 * beside the task's runs, not here. Read on its task's strongest fighter against the others of its
 * panel (`hub/fights.mjs`), each opponent's own states, gap, error and bank (`opponents`); one read
 * before, of its body's Warrior's mirror bank alone (`bank`). A change is judged on it (`judge`), and a skill is trialled and
 * installed only once it shows the skill helps (`notWinning`, `hub/recipe.mjs`). One that `waits`
 * was not read: no one has yet said that the skill's motion looks like it, or it was not ready to tune, why said, and its
 * fights are read once it is (`readFights`, `hub/skill.mjs`).
 */
export type FightReading = FightRead | { readonly failed: string } | { readonly waits: string };

/** A fight reading that read something (`FightReading`). */
export interface FightRead {
  readonly bank?: string;
  readonly game: string;
  readonly horizon: number;
  readonly read: number;
  readonly value: number;
  readonly without: number;
  readonly gap: number;
  readonly se: number;
  readonly moved: number;
  readonly beats: number;
  readonly opponents?: Readonly<Record<string, {
    readonly read: number;
    readonly gap?: number;
    readonly se?: number | null;
    readonly forked?: number;
    readonly same?: string;
    readonly bank: string;
  }>>;
  /** A change's: how the skill's value moved from its baseline's, state by state over the states both read. */
  readonly against?: { readonly states: number; readonly mean: number; readonly se: number };
}

export interface Changed {
  readonly type: "changed";
  readonly at: string;
  readonly by: string;
  /** Who held the task as its code moved with no change reported (`by` "moved"), where someone did. */
  readonly held?: string;
  readonly task: string;
  readonly commit: string;
  readonly note: string;
}

export interface Judged {
  readonly type: "judged";
  readonly at: string;
  readonly task: string;
  readonly commit: string;
  readonly kept: boolean;
  /**
   * What `judge` said of it against the code it changed, where not better, and against the task's
   * best; `held` is said by no judge now, and read of the record's facts that hold it.
   */
  readonly did?: "same" | "held" | "worse";
  readonly progress?: "better" | "same" | "held" | "worse";
  readonly reverted?: string;
  readonly why?: string;
}

export interface Verdict {
  readonly type: "verdict";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly look: string;
  readonly looks: boolean;
  /**
   * Whether, however rough, it is recognisably the motion (a run, a walk, a punch), where it does not
   * look like it: the bar its search and its learned actor wait on (the skill recipe's step 3), and no other.
   */
  readonly motion?: boolean;
  /**
   * The two looks a change was judged from, by id, its own and the one before it, and the one that shows the motion better, null for
   * neither: what the change did to the look, where `looks` is of all that is still wrong with it. None where no look came before.
   */
  readonly pair?: readonly string[];
  readonly better?: string | null;
  /** Of a no, which of the requirements of its task the motion fails, word for word: a no is of what was asked for and nothing else. */
  readonly fails?: readonly string[];
  /** What else its looker saw wrong, which no requirement asks for: it holds nothing back. */
  readonly besides?: string;
  readonly note: string;
  readonly reverted?: string;
  readonly candidate?: true;
  /**
   * What was shown: its look's strips as one hash (`framesOf`, `hub/skill.mjs`), kept so the
   * verdict stands on those frames where the strips are gone.
   */
  readonly frames?: string;
}

export interface Tuning {
  readonly type: "tuning";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly code: string;
  readonly search: string;
  readonly out: string;
  readonly generations?: number;
  readonly hours?: number;
}

export interface Priced {
  readonly type: "priced";
  readonly at: string;
  readonly task: string;
  readonly seconds: number;
  readonly hours: number;
}

export interface Tuned {
  readonly type: "tuned";
  readonly at: string;
  readonly task: string;
  /** Which of its searches ended; none on a fact from when a skill had one. */
  readonly search?: string;
  readonly out: string;
  readonly kept?: "best" | "record" | "start";
  readonly score?: { readonly best: number; readonly base: number; readonly against: string };
  readonly look?: string;
  readonly lookCode?: string;
  readonly counted?: Count;
  readonly stopped?: string;
  readonly failed?: string;
}

/**
 * Many settings read from one playing of a skill's moments (`hub/design.mjs`): each setting's
 * place in the skill's Option with the low and the high it was played at (`dims`), what its high
 * is worth over its low with its error (`worth`, in their order), what the design's moments are
 * worth over the baseline's (`mean`), the moments read (`n`) and the file that keeps each
 * moment's point and value (`kept`).
 */
interface Design {
  readonly dims: readonly (readonly [string, number, number])[];
  readonly n: number;
  readonly playings?: number;
  readonly mean: { readonly value: number; readonly se: number };
  readonly worth: readonly { readonly value: number; readonly se: number }[];
  readonly kept: string;
}

/**
 * What first runs traded, summed (`landedOf`): the life their limbs dealt, the life their sides
 * took, and by the place that took most of a run's, how many runs and the life dealt in them; and
 * by that place, where their forks kept it, the limb's nearest pass to the foe's head over a run
 * (`near`): how many runs hold one, summed over them how far off the head it was and where it stood
 * off it on the striker's line (m), and how many stood off it each way.
 */
interface Landed {
  readonly dealt: number;
  readonly taken: number;
  readonly most: Readonly<Record<string, readonly [number, number]>>;
  readonly near?: Readonly<Record<string, NearPasses>>;
}

/** A limb's nearest passes to the foe's head at one place, summed over the runs (`Landed.near`). */
type NearPasses = Readonly<Record<"runs" | "distance" | "along" | "across" | "up" | "short" | "past" | "wide" | "high" | "low", number>>;

export interface Probed {
  readonly type: "probed";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly code: string;
  readonly files: readonly string[];
  /**
   * The level it was probed to, where not its fights: its cell (`CELL`: its look alone) or its
   * first runs in fights (`FIRST_RUNS`: its look and those moments); no fights were read.
   */
  readonly to?: string;
  /**
   * Probed to its first runs in fights (`FIRST_RUNS`): how many forks of its baseline's fights were
   * played to a span past the skill's first run, in how many the skill ran, how many the code came
   * to by its baseline's picks, and where the runs begun at the baseline's moment landed beside the
   * baseline's own (`landedOf`, `research/skills/fight-runs.mjs`).
   */
  readonly moments?: {
    readonly asked: number;
    readonly read: number;
    readonly same?: number;
    readonly landed?: { readonly runs: number; readonly own: Landed; readonly beside: Landed };
    readonly design?: Design;
  };
  readonly look?: string;
  readonly count?: Count;
  /** Its fight reading, where it was probed to its fights. */
  readonly fights?: FightReading;
  /** How each level of its drill moved from the baseline's it was probed on, trial by trial (`Measured.drill`). */
  readonly drill?: readonly Said[];
  readonly failed?: string;
  /** How many seconds the hub took to look at it, where it timed it. */
  readonly seconds?: number;
}

export interface Ran {
  readonly type: "ran";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly run: string;
  readonly code: string;
  readonly args: readonly string[];
  readonly log: string;
  readonly said: string;
  readonly reference?: true;
  readonly moved?: true;
  readonly stopped?: string;
  readonly failed?: string;
  /** How many seconds the run took, where the hub timed it. */
  readonly seconds?: number;
  /** The finish's reading (its `rate` run): whether a fighter holding the skill stays above the record, and each fighter's. */
  readonly rated?: Rated;
}

/** Whether a skill fights better: each frontier fighter of its body played holding it, and the record it is read against. */
export interface Rated {
  readonly met: boolean;
  /**
   * Its task's bar read on its bouts, where the task has one: a finish is met only where it is, and
   * a trial reads it and is not held to it.
   */
  readonly bar?: BarReading;
  /**
   * Falls with nothing touching over the skill holders' bouts. `repeated` counts bouts with at
   * least two. Without a reading of every bout the mean is null and the limit is unmet.
   * A trial reports the limit and only the finish requires it.
   */
  readonly untouched?: {
    readonly maximum: number;
    readonly bouts: number;
    readonly read: number;
    readonly falls: number;
    readonly repeated: number;
    readonly mean: number | null;
    readonly met: boolean;
  };
  /**
   * A mirror's reading (`hub/finish.mjs`'s `mirror`): the fighter holding the skill and the one it
   * was made from, itself without it, its `[won, drawn, lost]` against that, and how far its score
   * moved `since` its mirror on another code. Its `pooled` is then each bout's score less a half,
   * and it names no `fighters`.
   */
  readonly mirror?: {
    readonly fighter: string;
    readonly from: string;
    readonly tally: readonly number[];
    readonly since?: { readonly code: string; readonly mean: number; readonly se: number };
  };
  /** Every fighter's pairs as one (`hub/finish.mjs`'s `pooled`): what it is met on. Absent on a reading before it was. */
  readonly pooled?: { readonly bouts: number; readonly mean: number; readonly se: number | null };
  /**
   * The fight reading it was asked on (`fightsOn`): its gap, error and states, so a gap in fights
   * is set beside what it came to in bouts.
   */
  readonly fights?: { readonly gap: number; readonly se: number; readonly read: number } | null;
  readonly record: { readonly fighter: string | null; readonly rating: number | null };
  readonly fighters: readonly {
    readonly from: string;
    readonly fighter: string;
    /**
     * Its rating as the finish ended, on a reading before a fighter holding a variation being
     * developed was left unrated (`developing`).
     */
    readonly rating?: number | null;
    readonly compute: number | null;
    readonly failed?: string;
    /**
     * Its bouts and its base's (`from`) against the opponents it played that the skill meets, each
     * beside the other at the same opponent, gap and side: how many, each side's `[won, drawn,
     * lost]`, the mean difference a bout (a win one, a draw a half) and its standard error (null
     * under two), and the opponents left out, the skill never on offer against them.
     */
    readonly against?: {
      readonly opponents: readonly string[];
      readonly bouts: number;
      readonly with: readonly number[];
      readonly without: readonly number[];
      readonly mean: number;
      readonly se: number | null;
      readonly unmet: readonly string[];
    };
  }[];
}

interface Rising {
  readonly type: "rising";
  readonly task: string;
  readonly by: string;
  readonly at: string;
  /** First among the old ways up, or null for their usual order. */
  readonly control: string | null;
  /** Each arm has only its named ascent, with no alternative transitions. */
  readonly isolated?: true;
}

interface RiseTotals {
  readonly seconds: number;
  readonly failed: number;
  readonly slow: number;
  readonly techniques: Readonly<Record<string, {
    readonly attempts: number;
    readonly reached: number;
    readonly failed: Readonly<Record<string, number>>;
  }>>;
}

interface Rises {
  readonly type: "rises";
  readonly task: string;
  readonly by: string;
  readonly at: string;
  readonly commit: string;
  readonly code: string;
  readonly confirm: boolean;
  readonly seconds: number;
  /** A short trace on the training twins. Never a paired score or confirmation. */
  readonly trace?: {
    readonly dir: string;
    readonly trials: readonly string[];
    readonly seconds: number;
    readonly every: number;
    readonly strips: boolean;
    readonly paired: boolean;
  };
  readonly failed?: string;
  readonly result?: {
    readonly met: boolean;
    readonly within: number;
    readonly cap: number;
    readonly rates: readonly {
      readonly hz: number;
      readonly met: boolean;
      readonly reasons: readonly string[];
      readonly before: RiseTotals;
      readonly after: RiseTotals;
      readonly delta: { readonly bouts: number; readonly mean: number; readonly se: number | null };
      readonly missing: number;
      readonly different: readonly string[];
      readonly falls: readonly (readonly [string, number | string, number | string])[];
    }[];
  };
}

export interface Regression {
  readonly type: "regression";
  readonly task: string;
  readonly at: string;
  readonly by: "owner";
  readonly note: string;
  readonly fighter: string;
  readonly against: string;
  readonly stage: string;
  readonly starts: number;
  readonly commit: string;
  readonly baselineAt: string;
}

interface RegressionPlay {
  readonly commit: string;
  readonly at: string;
  readonly untouched: NonNullable<Rated["untouched"]>;
  readonly wins: number;
  readonly draws: number;
  readonly repeats: number;
}

interface PairedChange {
  readonly bouts: number;
  readonly mean: number;
  readonly se: number | null;
  readonly met: boolean;
}

export interface Ended {
  readonly type: "reopened" | "closed";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  /** When the time of one opened again is up (`SkillTask.due`). */
  readonly due?: string;
  /**
   * Whether all install runs and the finish passed, or a regression repair passed its check.
   * Closes before this field said only the finish's `met`.
   */
  readonly met?: boolean;
  /** The paired reading as it was at close, where repairing a regression. */
  readonly regression?: {
    readonly met: boolean;
    readonly reasons: readonly string[];
    readonly before?: RegressionPlay;
    readonly after?: RegressionPlay;
    readonly score?: PairedChange;
    readonly repeats?: PairedChange;
  };
  /** A close not met: what was asked of it and not shown met (`unmetRequirements`, `hub/recipe.mjs`). */
  readonly unmet?: readonly string[];
  /** A close not met: why it ends there, said by whoever closed it. */
  readonly note?: string;
}

/** What was asked of a task's skill since it was opened, in the words of whoever asked, one sentence each. */
interface Required {
  readonly type: "required";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly requirements: readonly string[];
}

/**
 * One of a task's requirements shown met: by pictures taken in the game (`evidence`, kept beside the look), of the motion its
 * `look` is of and of no other, so a change to the motion asks for it again.
 */
export interface Met {
  readonly type: "met";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly requirement: string;
  readonly look: string;
  readonly evidence: readonly string[];
  /** What the pictures show of it. */
  readonly note: string;
}

/**
 * A defect of the hub's that whoever held a skill task found, reported on it in place of a change
 * to the referee's files (`REFEREE`, `hub/recipe.mjs`).
 */
interface Reported {
  readonly type: "reported";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly note: string;
}

export type SkillEvent =
  | SkillTask
  | Drawn
  | Trade
  | Rising
  | Rises
  | Regression
  | Accompanying
  | Measured
  | Changed
  | Judged
  | Verdict
  | Tuning
  | Priced
  | Tuned
  | Probed
  | Ran
  | Ended
  | Required
  | Met
  | Reported;
/**
 * A fighter said not to fight back, by the one whose word draws a panel: on no panel drawn after
 * (`strongest`). The game cannot say it: it admits a body whose Mind pulls nothing to a fight
 * (Bare with no network names every effector as what it strikes with), and its rating, the
 * frontier's lowest, is beside those of fighters that do fight. It stays rated and on the frontier.
 */
export interface Limp {
  readonly type: "limp";
  readonly at: string;
  readonly by: string;
  readonly fighter: string;
  readonly note?: string;
}

export type HubEvent = Tried | ComputeReading | Limp | LapsesRead | MomentsKept | Drilled | CryptRead
  | FixOpened | FixApplied | FixDropped | StudyEvent | SkillEvent;

/**
 * The turns of a compute reading that count: all but the first, which warms the thread. Over the first 14 readings the first was the
 * dearest in 12, by the middle one a quarter over the mean of the rest and by up to twice, so it moved the middle of them.
 */
export const warmTurns = <T>(turns: readonly T[]): readonly T[] => turns.slice(1);

/** How compute is read now (`hub/play.mjs`): only readings by it count. */
export const COMPUTE_METHOD = "mirror-over-noop";
