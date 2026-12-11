/**
 * **The hub's record** (`hub/log.jsonl`, written by `hub/server.mjs`): the facts of the ratings
 * workflow, one JSON line each, and what is worked out from them. Anyone's hub appends to it and
 * Git merges two people's lines by keeping both (`merge=union`), so each line is a whole fact and
 * nothing here reads their order:
 * - `tried`: a fighter proposed and played against `games`' opponents, `[won, drawn, lost]` each,
 *   and each of those `bouts` (a fact written before they were kept has none), or `refused` by
 *   the game;
 * - `compute`: a reading of a fighter's compute by `method`, its CPU time a second of a bout of it
 *   against itself over that of the no-op mind's on the same body, on the same machine; `noop`,
 *   the no-op's there, ms a second of the bout, each side's share;
 * - `lapses`: a fighter's bouts against others played again for what they show of how the bodies
 *   move and finish (`LapsesRead`); nothing of the ratings.
 * Ratings, their history and the frontier are fitted from every bout; the hub page and the Arena
 * read them the same way.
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
import { bradleyTerry } from "../evaluation/rating.ts";
import { characterNamed, modelCharacter, modelHolding, type BodyModel } from "../core/bodies/models.ts";
import { withVariations } from "../core/bodies/spec/body.ts";
import type { Loadout } from "../core/bodies/items/held.ts";
import { randomStream, seedOf } from "../core/math/random.ts";
import { MINDS, skillsFor } from "./catalog.ts";
import { matchupSearch } from "../game/arena/matchup.ts";
import { writeAttributes } from "../game/attribute-link.ts";
import { writeSkills } from "../game/skill-link.ts";

/** What a fighter is made of: its mind a preset's id (`MINDS`), its loadout `[left, right]`. */
export interface Configuration {
  readonly body: string;
  readonly physique: Readonly<Record<string, number>>;
  readonly attributes: Readonly<Record<string, number>>;
  readonly loadout: readonly string[];
  readonly skills: readonly string[];
  readonly mind: string;
}

export interface Tried {
  readonly type: "tried";
  readonly at: string;
  readonly by: string;
  readonly commit: string;
  readonly fighter: string;
  readonly configuration: Configuration;
  readonly games?: Readonly<Record<string, readonly [number, number, number]>>;
  /** Each bout behind `games`, the Arena's to play again (`boutSearch`). */
  readonly bouts?: readonly Bout[];
  /** The opponents not played, the game refusing them on this code, with why (`hub/play.mjs`). */
  readonly skipped?: Readonly<Record<string, string>>;
  readonly refused?: string;
}

/** One bout of a fighter tried: against whom, `gap` m apart, on which side, and how it ended for the fighter, at what time of the bout, s. */
export interface Bout {
  readonly opponent: string;
  readonly gap: number;
  readonly left: boolean;
  readonly outcome: "won" | "drawn" | "lost";
  /** The verdict's ending (`Verdict.ending`). */
  readonly ending: string;
  readonly time: number;
  /** What the bout showed of each side but who won (`hub/lapses.mjs`): the fighter's, then its opponent's. A bout played before they were read has none. */
  readonly lapses?: readonly [Lapses, Lapses];
}

/** **One side's lapses in a bout** (`watchLapses`, `hub/lapses.mjs`), times in seconds of the bout. */
export interface Lapses {
  /** Each time it went down: when; whether a touch of the other body came in the second before; what its Mind was running before it; how far apart the two bodies were, m; and how many times what its Mind ran changed in the two seconds before (none on a bout read before that was). A body down again within a second and a half of being down has not risen, and is no new fall. */
  readonly falls: readonly (readonly [time: number, touched: boolean, doing: string | null, apart: number, picks?: number])[];
  /** Each spell it lay: from when to when, and how long after it went down the first blow that wounded it lying came, null where none did. */
  readonly lay: readonly (readonly [from: number, to: number, hit: number | null])[];
  /** The blows that wounded it while it stood and the share of its full life they took, then the same while it lay; none on a bout read before they were. */
  readonly wounds?: readonly [standing: number, standingLife: number, lying: number, lyingLife: number];
  /** The strikes it began at its foe standing and at its foe lying, then the share of the foe's full life the blows took that landed while a strike of its ran, at each; none on a bout read before they were. */
  readonly strikes?: readonly [standing: number, lying: number, standingLife: number, lyingLife: number];
  /** Each strike it ended (an action aimed at a body): when it began, s, the action, the limb, how it ended, whether it committed, the share of the foe's full life the blows took while it ran, and whether the foe was down as it began; none on a bout read before they were. */
  /** The seconds its foe was down, by what it did then: `down` itself, or its Mind's kind of course. */
  readonly beside?: Readonly<Record<string, number>>;
  readonly ends?: readonly (readonly [began: number, action: string, limb: string, how: string, committed: boolean, life: number, lying: boolean, stood?: readonly [stagger: number, width: number, height: number] | null])[];
  /** How many times what its Mind ran changed while it was up, and the seconds it was up; none on a bout read before they were. */
  readonly picks?: readonly [changes: number, seconds: number];
  /** The seconds it travelled on its feet, by the way it went against the way its pelvis faced; and, of those backward, the seconds its foe was behind it. */
  readonly went: readonly [forward: number, sideways: number, backward: number, backToFoe: number];
  /** Each stretch it went backward: from when to when, whether its foe was behind it for most of it, and what its Mind was running as it began. */
  readonly backs: readonly (readonly [from: number, to: number, foeBehind: boolean, doing: string | null])[];
  /** How many times a foot of its stance met the ground while it was up, and each that slid along it while the ground bore it: when it met the ground, which foot, how far it slid at the most, m, how long the ground bore it, s, where its stance was in its step, how far from its aim it met the ground where it was the stance's own step's (m, else null), and what its Mind was running; none on a bout read before they were. */
  readonly landings?: readonly [landings: number, slid: readonly (readonly [time: number, foot: string, slid: number, seconds: number, phase: string, fromAim: number | null, doing: string | null])[]];
}

/**
 * **A fighter's bouts played for their lapses**, against the opponents its `bouts` name
 * (`POST /lapses`, `hub/server.mjs`). It makes no fighter of the record and nothing of the
 * ratings reads it: its fighter and opponents may be none of the record's (the Arena's own
 * Warrior), so it keeps each one's configuration by its id.
 */
export interface LapsesRead {
  readonly type: "lapses";
  readonly at: string;
  readonly by: string;
  /** The commit they were played on. */
  readonly commit: string;
  readonly fighter: string;
  readonly configurations: Readonly<Record<string, Configuration>>;
  readonly bouts: readonly Bout[];
}

/**
 * **A bout of two fighters as an Arena link**: `left` and `right`, `gap` m apart, each its body's
 * character under its mind preset, holding its loadout, with its attributes and skills. The hub
 * plays the recipe the Arena reads from it (`recipeOf`, `hub/play.mjs`), so the link plays the
 * bout the hub played.
 */
export function boutSearch(left: Configuration, right: Configuration, gap: number): string {
  const query = new URLSearchParams({ play: "arena", gap: String(gap), control: `${left.mind},${right.mind}` });
  for (const [side, c] of [["left", left], ["right", right]] as const) {
    query.set(`${side}.loadout`, c.loadout.join(","));
    writeAttributes(query, side, c.attributes);
    writeSkills(query, side, c.skills);
  }
  return matchupSearch(`?${query}`, { left: modelCharacter(left.body as BodyModel), right: modelCharacter(right.body as BodyModel) });
}

/**
 * **A fighter as the research tools name an entrant** (`mind/body/left,right`, each
 * `+skill/variation` its character holds in place of its own, `variedSubjects`): every variation
 * of each skill whose variations differ from its character's, among those its body holding its
 * loadout is offered (`skillsFor`, as `describe` reads them). Null where no name is it: a physique
 * or attributes set, or a skill of its character's it does not hold at all.
 */
export function entrantOf(c: Configuration): string | null {
  if (Object.keys(c.physique).length || Object.keys(c.attributes).length) return null;
  const model = c.body as BodyModel, offered = new Set(skillsFor(modelHolding(model, { left: c.loadout[0], right: c.loadout[1] } as Loadout)).flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`)));
  const own = characterNamed(modelCharacter(model)).skills, skillOf = (name: string) => name.slice(0, name.indexOf("/"));
  const variations = (list: readonly string[], skill: string) => list.filter((name) => skillOf(name) === skill).sort().join(",");
  const differ = [...new Set(c.skills.map(skillOf))].filter((skill) => variations(c.skills, skill) !== variations(own, skill));
  const chosen = c.skills.filter((name) => differ.includes(skillOf(name))), key = (list: readonly string[]) => list.filter((name) => offered.has(name)).sort().join(",");
  if (key(withVariations(own, chosen)) !== key(c.skills)) return null;
  return `${c.mind}/${c.body}/${c.loadout.join(",")}${chosen.map((name) => `+${name}`).join("")}`;
}

export interface ComputeReading {
  readonly type: "compute";
  readonly at: string;
  readonly fighter: string;
  readonly compute: number;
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
  /** The fighters it is judged on and against, fixed as it opened (`strongest`), the strongest first; drawn again since (`Drawn`), those. One opened before a task had them has none: it has nothing to be read against, and is as closed (`skillTasks`). */
  readonly panel?: readonly string[];
  /** The bar it is held to, fixed as it opened, where it was opened with one. */
  readonly bar?: Bar;
  /** What its skill may cost in fights for how it moves, a bout, where one was set (`Trade`). */
  readonly trade?: number;
  /** The variations its bodies hold beside its own on its cell, each of another skill, where they were set (`Held`): a stance's walk. */
  readonly with?: readonly string[];
  /** Who asked its bar and on whose word, in their words. */
  readonly note?: string;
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
 * The variations a skill task's bodies hold beside its own on its cell (`with`, each of another
 * skill; none, its cell's own), set by `POST /tasks/<id>/with`: a stance read on a walk its
 * variation does not name (`stance/upright` on `stance-walk/strides`, whose arms swing). A look
 * of other variations is another look, so its code is measured again (`heldNow`); its fighters
 * hold its variation alone, so its fights stand.
 */
export interface Held {
  readonly type: "with";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly with: readonly string[];
  /** On whose word, in their words. */
  readonly note?: string;
}

/** A look's numbers of each way its trials came out, by outcome and then by name. */
export type ByOutcome = Readonly<Record<string, Readonly<Record<string, number>>>>;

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
  readonly actor?: Count;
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
  /** A change's: how its cell's trials and its fights' first runs moved from its baseline's, trial by trial over those both codes played (`drillSaid`, `hub/skill.mjs`), where both kept each trial's value. */
  readonly drill?: readonly Said[];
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
 * was not read: the skill's motion was not yet ready to tune, why said, and its fights are read
 * once it is (`readFights`, `hub/skill.mjs`).
 */
export type FightReading =
  | { readonly bank?: string; readonly game: string; readonly horizon: number; readonly read: number; readonly value: number; readonly without: number; readonly gap: number; readonly se: number; readonly moved: number; readonly beats: number;
      readonly opponents?: Readonly<Record<string, { readonly read: number; readonly gap?: number; readonly se?: number | null; readonly forked?: number; readonly same?: string; readonly bank: string }>>;
      /** A change's: how the skill's value moved from its baseline's, state by state over the states both read. */
      readonly against?: { readonly states: number; readonly mean: number; readonly se: number } }
  | { readonly failed: string }
  | { readonly waits: string };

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
  /** What `judge` said of it against the code it changed, where not better, and against the task's best; `held` is said by no judge now, and read of the record's facts that hold it. */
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
   * look like it: the bar its search and its learned actor wait on (the skill recipe's step 3).
   */
  readonly motion?: boolean;
  readonly note: string;
  readonly reverted?: string;
  readonly candidate?: true;
  /** What was shown: its look's strips as one hash (`framesOf`, `hub/skill.mjs`), kept so the verdict stands on those frames where the strips are gone. */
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
interface Design { readonly dims: readonly (readonly [string, number, number])[]; readonly n: number; readonly playings?: number; readonly mean: { readonly value: number; readonly se: number }; readonly worth: readonly { readonly value: number; readonly se: number }[]; readonly kept: string }
/**
 * What first runs traded, summed (`landedOf`): the life their limbs dealt, the life their sides took, and by the place that took most of a run's, how many runs and the life dealt in them;
 * and by that place, where their forks kept it, the limb's nearest pass to the foe's head over a run (`near`): how many runs hold one, summed over them how far off the head it was and
 * where it stood off it on the striker's line (m), and how many stood off it each way.
 */
interface Landed { readonly dealt: number; readonly taken: number; readonly most: Readonly<Record<string, readonly [number, number]>>; readonly near?: Readonly<Record<string, Readonly<Record<"runs" | "distance" | "along" | "across" | "up" | "short" | "past" | "wide" | "high" | "low", number>>>> }

export interface Probed {
  readonly type: "probed";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly code: string;
  readonly files: readonly string[];
  /** The level it was probed to, where not its fights: its cell (`CELL`: its look alone) or its first runs in fights (`FIRST_RUNS`: its look and those moments); no fights were read. */
  readonly to?: string;
  /** Probed to its first runs in fights (`FIRST_RUNS`): how many forks of its baseline's fights were played to a span past the skill's first run, in how many the skill ran, how many the code came to by its baseline's picks, and where the runs begun at the baseline's moment landed beside the baseline's own (`landedOf`, `research/skills/fight-runs.mjs`). */
  readonly moments?: { readonly asked: number; readonly read: number; readonly same?: number; readonly landed?: { readonly runs: number; readonly own: Landed; readonly beside: Landed }; readonly design?: Design };
  readonly look?: string;
  readonly count?: Count;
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
  /** Its task's bar read on its bouts, where the task has one: a finish is met only where it is, and a trial reads it and is not held to it. */
  readonly bar?: BarReading;
  /** A mirror's reading (`hub/finish.mjs`'s `mirror`): the fighter holding the skill and the one it was made from, itself without it, its `[won, drawn, lost]` against that, and how far its score moved `since` its mirror on another code. Its `pooled` is then each bout's score less a half, and it names no `fighters`. */
  readonly mirror?: { readonly fighter: string; readonly from: string; readonly tally: readonly number[]; readonly since?: { readonly code: string; readonly mean: number; readonly se: number } };
  /** Every fighter's pairs as one (`hub/finish.mjs`'s `pooled`): what it is met on. Absent on a reading before it was. */
  readonly pooled?: { readonly bouts: number; readonly mean: number; readonly se: number | null };
  /** The fight reading it was asked on (`fightsOn`): its gap, error and states, so a gap in fights is set beside what it came to in bouts. */
  readonly fights?: { readonly gap: number; readonly se: number; readonly read: number } | null;
  readonly record: { readonly fighter: string | null; readonly rating: number | null };
  readonly fighters: readonly {
    readonly from: string;
    readonly fighter: string;
    /** Its rating as the finish ended, on a reading before a fighter holding a variation being developed was left unrated (`developing`). */
    readonly rating?: number | null;
    readonly compute: number | null;
    readonly failed?: string;
    /**
     * Its bouts and its base's (`from`) against the opponents it played that the skill meets, each
     * beside the other at the same opponent, gap and side: how many, each side's `[won, drawn,
     * lost]`, the mean difference a bout (a win one, a draw a half) and its standard error (null
     * under two), and the opponents left out, the skill never on offer against them.
     */
    readonly against?: { readonly opponents: readonly string[]; readonly bouts: number; readonly with: readonly number[]; readonly without: readonly number[];
      readonly mean: number; readonly se: number | null; readonly unmet: readonly string[] };
  }[];
}

export interface Ended {
  readonly type: "reopened" | "closed";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  /** A close's: whether it closes done, its finish met and every install run run (closes before this field said only the finish's `met`). */
  readonly met?: boolean;
  /** A close not met: why it ends there, said by whoever closed it. */
  readonly note?: string;
}

/** A defect of the hub's that whoever held a skill task found, reported on it in place of a change to the referee's files (`REFEREE`, `hub/recipe.mjs`). */
export interface Reported {
  readonly type: "reported";
  readonly at: string;
  readonly by: string;
  readonly task: string;
  readonly note: string;
}

export type SkillEvent = SkillTask | Drawn | Trade | Held | Measured | Changed | Judged | Verdict | Tuning | Priced | Tuned | Probed | Ran | Ended | Reported;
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

export type HubEvent = Tried | ComputeReading | Limp | LapsesRead | SkillEvent;

/** How compute is read now (`hub/play.mjs`): only readings by it count. */
export const COMPUTE_METHOD = "mirror-over-noop";

/** The record's facts from its text. */
export function readRecord(text: string): HubEvent[] {
  return text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line) as HubEvent);
}

const played = (events: readonly HubEvent[]): Tried[] => events.filter((e): e is Tried => e.type === "tried" && e.games !== undefined);

/** Every fighter played, by id, and every bout between two of them. */
export function pool(events: readonly HubEvent[]) {
  const fighters = new Map<string, Configuration>(), games: { a: string; b: string; won: number; drawn: number; lost: number }[] = [];
  for (const tried of played(events)) {
    fighters.set(tried.fighter, tried.configuration);
    for (const [opponent, [won, drawn, lost]] of Object.entries(tried.games!)) games.push({ a: tried.fighter, b: opponent, won, drawn, lost });
  }
  return { fighters, games };
}

/**
 * **The variations being developed**, each as its body and variation: those whose last skill task
 * has not closed done (`Ended.met`). A fighter holding one is that task's reading (the fighters
 * its trial and its finish give the skill to), not a fighter of the record: it is not rated
 * (`fielded`), so it is on no frontier and on no task's panel, and a skill is developed against
 * the configurations there were before it. Once its task closes done, its holders are rated like
 * any other. The head punch's first task rated its holders as it went: ten fighters holding a
 * punch its bouts did not show to help, four of them the highest-rated.
 */
export function developing(events: readonly HubEvent[]): Set<string> {
  const of = new Map<string, string>(), open = new Set<string>();
  for (const e of events) {
    if (e.type === "skill-task") open.add(of.set(e.task, `${e.body} ${e.variation}`).get(e.task)!);
    else if ((e.type === "closed" || e.type === "reopened") && of.has(e.task)) open[e.type === "closed" && e.met ? "delete" : "add"](of.get(e.task)!);
  }
  return open;
}

/** The plays of the record's fighters, those holding no variation being developed (`developing`), each without its bouts against the others. */
function fielded(events: readonly HubEvent[]): Tried[] {
  const unfinished = developing(events), all = played(events);
  const out = new Set(all.filter(({ configuration: c }) => c.skills.some((variation) => unfinished.has(`${c.body} ${variation}`))).map((tried) => tried.fighter));
  return out.size ? all.filter((tried) => !out.has(tried.fighter)).map((tried) => ({ ...tried, games: Object.fromEntries(Object.entries(tried.games!).filter(([opponent]) => !out.has(opponent))) })) : all;
}

/** Each fighter's rating, fitted to every bout between the record's fighters (`fielded`; `bradleyTerry`, mean 1000), by id. */
export function ratingsOf(events: readonly HubEvent[]): Map<string, number> {
  const { fighters, games } = pool(fielded(events)), names = [...fighters.keys()], index = new Map(names.map((name, i) => [name, i]));
  const scored = games.flatMap((g) => ([[1, g.won], [0.5, g.drawn], [0, g.lost]] as const)
    .flatMap(([score, count]) => Array.from({ length: count }, () => ({ i: index.get(g.a)!, j: index.get(g.b)!, score }))));
  const elos = names.length ? bradleyTerry(names.length, scored, { mean: 1000 }) : [];
  return new Map(names.map((name, i) => [name, Math.round(elos[i]!)]));
}

/**
 * The ratings over time: after each fighter played, its rating and its opponents', as every bout to
 * then fits them; and at the last play, every fighter's whose rating moved since its own last point,
 * so each fighter's last point is its rating now (`ratingsOf`).
 */
export function ratingHistory(events: readonly HubEvent[]): { fighter: string; at: string; elo: number }[] {
  const tries = fielded(events).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), points = [], last = new Map<string, number>();
  for (let k = 0; k < tries.length; k++) {
    const tried = tries[k]!, elos = ratingsOf(tries.slice(0, k + 1));
    for (const fighter of [tried.fighter, ...Object.keys(tried.games!)]) {
      points.push({ fighter, at: tried.at, elo: elos.get(fighter)! });
      last.set(fighter, elos.get(fighter)!);
    }
  }
  const now = ratingsOf(tries), at = tries.at(-1)?.at;
  for (const [fighter, elo] of now) if (last.get(fighter) !== elo) points.push({ fighter, at: at!, elo });
  return points;
}

/** Each fighter's compute, the mean of its readings by `COMPUTE_METHOD`, by id. */
export function computeOf(events: readonly HubEvent[]): Map<string, number> {
  const readings = new Map<string, number[]>();
  for (const e of events) if (e.type === "compute" && e.method === COMPUTE_METHOD) readings.set(e.fighter, [...readings.get(e.fighter) ?? [], e.compute]);
  return new Map([...readings].map(([fighter, all]) => [fighter, all.reduce((a, b) => a + b) / all.length]));
}

/**
 * **A fighter in words**, from the game's own names: its body's character (unless `body` is false),
 * its mind preset's label, what it holds where its hands are not empty, the physique and attributes
 * set, and the skills it holds beyond or lacks against its character's, among those offered.
 */
export function describe(c: Configuration, { body = true } = {}): string {
  const model = c.body as BodyModel, character = characterNamed(modelCharacter(model)), loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const offers = skillsFor(modelHolding(model, loadout)), named = (held: string) => {
    const [skill, variation] = held.split("/"), offer = offers.find((o) => o.skill === skill);
    return `${offer?.label ?? skill}${variation === skill || offer?.variations.length === 1 ? "" : ` (${variation})`}`;
  };
  const offered = new Set(offers.flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`))), usual = character.skills.filter((s) => offered.has(s));
  const set = (values: Readonly<Record<string, number>>) => Object.entries(values).map(([key, value]) => `${key} ${value}`);
  return [...body ? [character.label] : [], MINDS[c.mind]?.label ?? c.mind, ...c.loadout.every((hand) => hand === "empty") ? [] : [`holding ${c.loadout.join(" and ")}`],
    ...set(c.physique), ...set(c.attributes), ...c.skills.filter((s) => !usual.includes(s)).map((s) => `+ ${named(s)}`),
    ...usual.filter((s) => !c.skills.includes(s)).map((s) => `− ${named(s)}`)].join(" · ");
}

/** A fighter on the frontier: what it is beside its body, its rating and its compute. */
export interface FrontierFighter {
  readonly fighter: string;
  readonly label: string;
  readonly rating: number;
  readonly compute: number;
  readonly configuration: Configuration;
}

/** Each body, physique and loadout apart: the frontier's default `group`. */
const sameBody = (c: Configuration) => JSON.stringify([c.body, c.physique, c.loadout]);

/** Every fighter both rated and read, as the frontier holds one. */
function rated(events: readonly HubEvent[]): FrontierFighter[] {
  const elo = ratingsOf(events), cost = computeOf(events);
  return [...pool(events).fighters].filter(([id]) => elo.has(id) && cost.has(id))
    .map(([id, configuration]) => ({ fighter: id, label: describe(configuration, { body: false }), rating: elo.get(id)!, compute: cost.get(id)!, configuration }));
}

/**
 * **The frontier**: every fighter rated and read no other of its `group` is both stronger and
 * cheaper than, the cheapest first; by default each body, physique and loadout apart.
 */
export function frontierOf(events: readonly HubEvent[], group = sameBody): FrontierFighter[] {
  const all = rated(events), on = new Set<FrontierFighter>();
  // A fighter is on it when it rates higher than every cheaper fighter of its group and no fighter of its compute rates higher.
  for (const block of computeBlocks(all, group)) if (block.top > block.cheaperBest) for (const e of block.fighters) if (e.rating === block.top) on.add(e);
  return all.filter((e) => on.has(e)).sort((a, b) => a.compute - b.compute);
}

/**
 * The fighters of each `group` by equal compute, cheapest first, each block with its best rating
 * (`top`) and the best of every cheaper fighter of its group (`cheaperBest`, -Infinity with none):
 * one sort and one pass, so the frontier's work grows as N log N, not N².
 */
function computeBlocks(all: readonly FrontierFighter[], group: (c: Configuration) => string) {
  const groups = new Map<string, FrontierFighter[]>(), blocks: { fighters: FrontierFighter[]; top: number; cheaperBest: number }[] = [];
  for (const e of all) {
    const key = group(e.configuration);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }
  for (const members of groups.values()) {
    const sorted = [...members].sort((a, b) => a.compute - b.compute);
    let cheaperBest = -Infinity;
    for (let i = 0; i < sorted.length;) {
      let j = i;
      while (j < sorted.length && sorted[j]!.compute === sorted[i]!.compute) j++;
      const fighters = sorted.slice(i, j), top = Math.max(...fighters.map((e) => e.rating));
      blocks.push({ fighters, top, cheaperBest });
      cheaperBest = Math.max(cheaperBest, top);
      i = j;
    }
  }
  return blocks;
}

/** How many frontier fighters a submission plays at most (`panelOf`), and how many fighters a skill task is judged on and against (`strongest`). */
export const PANEL_SIZE = 6;

/**
 * **The fighters a skill task on `body` is judged on and against**, fixed as it opens: the
 * `size` highest-rated of the frontier (`frontierOf`, every body's), the strongest first. Two
 * have a place among them whatever their rating, the last of the others giving theirs: `body`'s
 * own highest-rated of the frontier, so the skill has a fighter to be read on, and the opponent
 * of the task's bar (`against`, `Bar`), so a skill held to a bar is read against the fighter the
 * bar names from its first measure. The bar's opponent is fought and never read on, so it is not
 * the body's own; it is the one fighter here the rules below do not choose (`barRefusal` checks
 * it as the task opens), and it comes last where it is not of the frontier. The frontier, because its fighters differ in
 * kind, each the strongest at what it costs: the highest-rated of every fighter were six of one
 * Mind a setting apart (the head punch's, 1100 to 1109, two of them the same fights), a skill
 * read in its own mirror. The strongest of it, because the frontier always holds its cheapest
 * fighter, a body lying limp, its lowest-rated, and none said not to fight back (`Limp`): a skill
 * that hits a body lying still reads as helping. Only those the game plays now: the record keeps
 * a fighter whose Mind preset has since left the game, rated and on the frontier, and a fight
 * reading that names one fails whole (the head punch's, on `option-imitator-forked`). None holds
 * the task's variation: a fighter holding a variation being developed is not rated
 * (`developing`), so what a skill adds is read on a fighter given it, against opponents that
 * stay as they are while it changes. Fixed, because
 * every trial and finish adds bouts the ratings are fitted to again: read from them each time, a
 * task's opponents would change under it, and a change could not be set beside the code it
 * changed.
 */
export function strongest(events: readonly HubEvent[], body: string, against: string | null = null, size = PANEL_SIZE): string[] {
  const limp = new Set(events.filter((e): e is Limp => e.type === "limp").map((e) => e.fighter));
  const front = frontierOf(events).filter((e) => MINDS[e.configuration.mind] && !limp.has(e.fighter)).sort((a, b) => b.rating - a.rating || a.fighter.localeCompare(b.fighter)), ranked = front.map((e) => e.fighter);
  const own = front.find((e) => e.configuration.body === body && e.fighter !== against)?.fighter;
  const seated = [against, own].filter((one): one is string => typeof one === "string");
  const others = ranked.filter((id) => !seated.includes(id)).slice(0, Math.max(0, size - seated.length));
  return [...ranked.filter((id) => others.includes(id) || seated.includes(id)), ...seated.filter((id) => !ranked.includes(id))];
}

/**
 * **Why `against` cannot be the opponent of a bar** on a task on `variation`, or null where it
 * can. It is asked what a panel's fighters are (`strongest`), all but a place on the frontier: a
 * fighter of the record, of a Mind the game plays now, not said not to fight back, not holding
 * the variation, and with an entrant's name (`entrantOf`), so the task's fights are read against it.
 */
export function barRefusal(events: readonly HubEvent[], against: string, variation: string): string | null {
  const foe = pool(events).fighters.get(against);
  if (!foe) return `${against} is no fighter of the record: propose it in the ratings task first`;
  if (!MINDS[foe.mind]) return `${against} is of a Mind the game no longer plays (${foe.mind})`;
  if (events.some((e) => e.type === "limp" && e.fighter === against)) return `${against} is said not to fight back`;
  if (foe.skills.includes(variation)) return `${against} holds ${variation}: a skill is read against fighters that stay as they are while it changes`;
  if (!entrantOf(foe)) return `${against} has no entrant's name, so no fight could be read against it`;
  return null;
}

/**
 * **The fighters a submission `id` plays**, out of `front` (`frontierOf`, cheapest first), in the
 * frontier's order. Where the frontier holds `size` others or fewer, it plays all of them.
 * Otherwise it plays `size` of them drawn at random, with `id` as the seed: the same fighter
 * submitted again draws the same ones, and different fighters draw different ones, so over many
 * submissions every frontier fighter gets played. This keeps a submission's bouts fixed however
 * large the frontier grows.
 */
export function panelOf(front: readonly FrontierFighter[], id: string, size = PANEL_SIZE): string[] {
  const ids = front.map((e) => e.fighter).filter((fighter) => fighter !== id), draw = randomStream(seedOf(0, id));
  while (ids.length > size) ids.splice(Math.floor(draw.next() * ids.length), 1);
  return ids;
}

/**
 * **How far below the frontier** each fighter rated and read stands, by id: the most rating any
 * other of its `group` (`frontierOf`'s) at no more compute holds over it, or 0. On the frontier, 0.
 */
export function belowFrontier(events: readonly HubEvent[], group = sameBody): Map<string, number> {
  const all = rated(events), below = new Map<FrontierFighter, number>();
  for (const { fighters, top, cheaperBest } of computeBlocks(all, group)) for (const e of fighters) below.set(e, Math.max(0, top - e.rating, cheaperBest - e.rating));
  return new Map(all.map((e) => [e.fighter, below.get(e)!]));
}

/**
 * **What a change did**, its look `after` against the look of the code it changed `before`. The
 * hub says it; the agent decides what to keep. In its fights, what a skill is for, where both
 * were read in them (`against`: its fights against its baseline's state by state, `pairedOver`):
 * `worse` or `better` where they moved by more than twice their error. Where its fights do not
 * tell, on their own moments the same way (`first`, the change's `FIRST_RUNS` reading: the second
 * from each first run of the skill in its baseline's fights, read at half the fights' error): the
 * head punch's aim at the face read +0.0061 ± 0.0021 there and +0.0022 ± 0.0041 in its fights.
 * Where neither tells, `same`.
 *
 * Its cell's counts say nothing of it: a strike's drill told none of its changes the way its
 * fights then did. A look that plays nothing has no fights to be read in, so of it only whether
 * it plays is said: `better` where nothing played before (a skill not written yet) and it plays,
 * `worse` where it played and no longer does.
 */
export function judge(before: Count, after: Count, { against = null, first = null }: { readonly against?: { readonly mean: number; readonly se: number } | null; readonly first?: Said | null } = {}): "better" | "same" | "worse" {
  if (against && Math.abs(against.mean) > 2 * against.se) return against.mean > 0 ? "better" : "worse";
  if (first && told(first)) return told(first) > 0 ? "better" : "worse";
  if (!before.trials !== !after.trials) return after.trials ? "better" : "worse";
  return "same";
}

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

/** Which way a reading tells a change went: up (1) or down (-1) where it moved past twice its error, else neither (0). */
export const told = (said: Said): -1 | 0 | 1 => Math.abs(said.moved) > 2 * said.se ? (said.moved > 0 ? 1 : -1) : 0;

/**
 * The level a fight reading's first runs are read as (`firstRunsOf`,
 * `research/skills/fight-runs.mjs`): each moment of a real fight where its baseline's Mind first
 * ran the skill, the second from there under the baseline and under the change, set side by side
 * as a drill's trials are. It is of forks its fights played, and costs nothing more; held to the
 * fights with every other level (`foretold`), it says whether those moments alone, the forks the
 * skill ran in and a second of each, would have read each change as the whole reading did.
 */
export const FIRST_RUNS = "its first runs in fights";

/** The dearest reading a change is given, which every cheaper one is held to (`foretold`). */
export const DEAREST = "its fights";

/**
 * **What each reading of a skill said of a change**, the cheapest first, of the skill as it
 * fights (with its learned actor where it runs one, `Count.actor`): on its cell, the share of its
 * trials passed with the error of two shares of that many trials, or, where the hub set the two
 * looks side by side trial by trial (the fact's `drill`), the mean change of a trial's value and
 * its error, which tells a change a share of 32 cannot; then its fights' first runs
 * (`FIRST_RUNS`, the fact's `drill` too); and last, where both were read in fights, its fights
 * against its baseline's state by state (`DEAREST`, the fact's `against`). A reading is cheap so
 * that a change can be tried on it in place of an hour of fights, which it is worth only as far
 * as it says what the fights then say (`foretold`).
 */
export function saidOf(before: Count, after: Count & { readonly fights?: FightReading; readonly drill?: readonly Said[] }): Said[] {
  const byTrial = (level: string) => (after.drill ?? []).find((one) => one.level === level);
  // With its actor where both played it: a look alone set beside one with its actor tells nothing.
  const both = !!before.actor && !!after.actor, { trials: m, passed: had } = both ? before.actor! : before, { trials: n, passed } = both ? after.actor! : after, p = passed / n, q = had / m;
  const cell = byTrial(CELL) ?? (n && m ? { level: CELL, moved: +(p - q).toFixed(4), se: +Math.sqrt(p * (1 - p) / n + q * (1 - q) / m).toFixed(4) } : null);
  const first = byTrial(FIRST_RUNS), against = after.fights && "against" in after.fights ? after.fights.against : undefined;
  return [...(cell ? [cell] : []), ...(first ? [first] : []), ...(against ? [{ level: DEAREST, moved: against.mean, se: against.se }] : [])];
}

/**
 * How one cheaper reading foretold a skill's fights, over the changes both read (`read`): at how
 * many both told the change the same way (`agreed`) and opposite ways (`opposed`), at how many
 * the fights told it and the reading did not (`missed`), and the reading did and the fights did
 * not (`alone`); at the rest neither told it.
 */
export interface Foretold {
  readonly level: string;
  readonly read: number;
  readonly agreed: number;
  readonly opposed: number;
  readonly missed: number;
  readonly alone: number;
}

/**
 * **How each cheaper reading of a skill foretold its fights**, over `changes`, each what its
 * readings said of it (`saidOf`), in the order they are first read: a reading that agrees with
 * the fights where both tell a change is one to try changes on; one that tells nothing where
 * fights do, or the other way, is not, and a change tried on it is tried on noise. The head
 * punch's cell and rungs were read at every change for days and nothing said whether they went
 * the way its fights did.
 */
export function foretold(changes: readonly (readonly Said[])[]): Foretold[] {
  const levels = new Map<string, { read: number; agreed: number; opposed: number; missed: number; alone: number }>();
  for (const said of changes) {
    const dearest = said.find((one) => one.level === DEAREST);
    if (!dearest) continue;
    for (const one of said) {
      if (one === dearest) continue;
      const row = levels.get(one.level) ?? levels.set(one.level, { read: 0, agreed: 0, opposed: 0, missed: 0, alone: 0 }).get(one.level)!;
      const cheap = told(one), fights = told(dearest);
      row.read++;
      if (cheap && fights) row[cheap === fights ? "agreed" : "opposed"]++;
      else if (fights) row.missed++;
      else if (cheap) row.alone++;
    }
  }
  return [...levels].map(([level, row]) => ({ level, ...row }));
}

/**
 * Where a skill task is: the hub measuring, a look's verdict awaited, an agent's change awaited,
 * the skill's search running or its best being written, or closed. No task is stopped for its
 * changes: it is worked until its skill is done.
 */
export type SkillStep = "measure" | "look" | "change" | "tune" | "closed";

/** A code a task kept: its look, and the change that made it, where one did (none for the code as it stood). */
export interface Kept {
  readonly measured: Measured;
  readonly change: string | null;
}

/** A change measured: its measure and that of the code it changed. */
export interface Change {
  readonly before: Measured;
  readonly after: Measured;
}

/**
 * **A skill task as its facts leave it**: its facts, oldest first; the codes it kept, the last its
 * code now (`kept`; a revert of the hub's took one off); its best code (`best`: the first, then
 * each a change made progress to or a run of the hub's wrote); the latest verdict on each code; a change not judged yet; the
 * search running (`tuning`); its best looked at and awaiting a verdict, or judged and
 * awaiting its write (`candidate`; `approved`, what its verdict said, which holds no write back); when its panel was last drawn again (`drawn`,
 * null where it is as it opened; its `task` holds the panel it has now); when the variations held
 * beside its own were last set (`held`, null where never; its `task` holds them); and whether it is
 * closed, as one with no panel is.
 */
export interface SkillTaskState {
  readonly task: SkillTask;
  readonly facts: readonly SkillEvent[];
  readonly kept: readonly Kept[];
  /** Each change measured, in order, with the code it changed (`foretold`). */
  readonly changes: readonly Change[];
  readonly baseline: Measured | null;
  readonly best: Measured | null;
  readonly verdicts: ReadonlyMap<string, Verdict>;
  readonly pending: Changed | null;
  readonly tuning: Tuning | null;
  readonly candidate: Tuned | null;
  /** What was said of its search's best's look: null where nothing yet, false where it was refused (it stays the task's, not written, until a change or another search). */
  readonly approved: boolean | null;
  readonly drawn: string | null;
  readonly held: string | null;
  readonly closed: boolean;
}

const isSkillEvent = (e: HubEvent): e is SkillEvent => e.type !== "tried" && e.type !== "compute" && e.type !== "limp" && e.type !== "lapses";

/** Whether two measures are of one skill on one game: the same look (the skill's code and records) read in fights forked on the same game. Only what measures it differs between them. */
const sameSkill = (a: Measured, b: Measured): boolean => a.look !== null && a.look === b.look
  && !!a.fights && !!b.fights && "game" in a.fights && "game" in b.fights && a.fights.game === b.fights.game;

/** Every skill task in the record, the oldest opened first. */
export function skillTasks(events: readonly HubEvent[]): SkillTaskState[] {
  const facts = events.filter(isSkillEvent).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  type Building = { task: SkillTask; facts: SkillEvent[]; kept: Kept[]; changes: Change[]; verdicts: Map<string, Verdict>; pending: Changed | null; after: Measured | null; best: Measured | null;
    tuning: Tuning | null; candidate: Tuned | null; approved: boolean | null; drawn: string | null; held: string | null; closed: boolean };
  const tasks = new Map<string, Building>();
  for (const e of facts) {
    if (e.type === "skill-task") { tasks.set(e.task, { task: e, facts: [e], kept: [], changes: [], verdicts: new Map(), pending: null, after: null, best: null, tuning: null, candidate: null, approved: null, drawn: null, held: null, closed: false }); continue; }
    const t = tasks.get(e.task);
    if (!t) continue;
    t.facts.push(e);
    switch (e.type) {
      case "measured":
        if (e.of !== "baseline") { t.after = e; break; }
        t.kept.push({ measured: e, change: null });
        // The code first read, or read again (as fights are read again, or as what measures it changed), is the best until a change makes progress on it.
        if (!t.best || t.best.code === e.code || sameSkill(t.best, e)) t.best = e;
        break;
      case "changed":
        t.pending = e; t.after = null;
        // A search's best is of the code it was searched on: written, or the code changed, it is no longer the task's.
        t.candidate = null; t.approved = null;
        break;
      case "judged":
        if (t.after && t.kept.length) t.changes.push({ before: t.kept.at(-1)!.measured, after: t.after });
        if (e.kept && t.after) t.kept.push({ measured: t.after, change: e.commit });
        // A change making progress on the best is the best. Facts before `progress` were judged against the code they changed.
        // A run's writing (a price fitted again, what each Option brings) is the hub's own and no try to take back: every fighter's Mind reads it,
        // so no reading before it is of the game it leaves, and its measure is what the task makes progress on from there.
        // And a code kept that is the best's skill on the best's game (`sameSkill`) is the best measured as it is measured now: nothing of it is to go back to.
        if (e.kept && t.after && (t.pending?.by === "run" || (e.progress ?? e.did ?? "better") === "better" || (t.best !== null && sameSkill(t.best, t.after)))) t.best = t.after;
        t.pending = null; break;
      case "verdict":
        t.verdicts.set(e.look, e);
        if (e.candidate && t.candidate) t.approved = e.looks;
        if (e.reverted) t.kept.pop();
        break;
      case "tuning": t.tuning = e; t.candidate = null; t.approved = null; break;
      case "tuned": t.tuning = null; t.candidate = e.kept === "best" && e.look ? e : null; t.approved = null; break;
      case "panel": t.task = { ...t.task, panel: e.panel }; t.drawn = e.at; break;
      case "trade": t.task = { ...t.task, trade: e.cost }; break;
      case "with": t.task = { ...t.task, with: e.with }; t.held = e.at; break;
      case "priced": case "probed": case "ran": case "reported": break;
      case "reopened": t.closed = false; break;
      case "closed": t.closed = true; break;
      default: { const never: never = e; throw new Error(`no skill fact ${JSON.stringify(never)}`); }
    }
  }
  return [...tasks.values()].map(({ after: _, ...state }) => ({ ...state, closed: state.closed || !state.task.panel, baseline: state.kept.at(-1)?.measured ?? null }));
}

/** A fight reading that read something. */
export type FightRead = Exclude<FightReading, { readonly failed: string } | { readonly waits: string }>;

/** Whether a fight reading is read as they are read now: at `FIGHT_HORIZON`. */
export const fightsNow = (fights: FightRead): boolean => fights.horizon === FIGHT_HORIZON;

/** Whether a reading of `state`'s task made at `at` (a measure's, a probe's, a trial's or finish's) is against the panel it has now: not one from before its panel was drawn again. */
export const readNow = (state: Pick<SkillTaskState, "drawn">, at: string): boolean => state.drawn === null || at >= state.drawn;

/** Whether a look of `state`'s task made at `at` is of the variations its bodies hold now: not one from before they were set (`Held`). */
export const heldNow = (state: Pick<SkillTaskState, "held">, at: string): boolean => state.held === null || at >= state.held;

/**
 * Where `state` is, the code checked out now being `code` (`codeKey`, the hub's): a code the task
 * has not read is measured first, and a code whose look played is looked at before it is changed.
 * A code whose look played and whose fights were not read as they are read now (`fightsNow`), or
 * against the panel it has now (`readNow`), is measured again, its look reused; one looked at
 * before the variations its bodies hold beside its own were set (`heldNow`), looked at again.
 */
export function skillStep(state: SkillTaskState, code: string): SkillStep {
  if (state.closed) return "closed";
  if (state.pending) return "measure";
  if (state.tuning || (state.candidate && state.approved !== null)) return "tune";
  const fights = state.baseline?.fights;
  if (state.baseline?.code !== code || !heldNow(state, state.baseline.at) || (state.baseline.look !== null && (fights === undefined || !readNow(state, state.baseline.at) || (!("failed" in fights) && !("waits" in fights) && !fightsNow(fights))))) return "measure";
  if (state.candidate && state.approved === null) return "look";
  return state.baseline.look !== null && !state.verdicts.has(state.baseline.look) ? "look" : "change";
}
