import { commandsBody } from "../../control/body.ts";
import type { Combatant } from "../combatant.ts";
import { woundedIn, type Fighter, type LandedBlow } from "../../combat/blows.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { ActionStatus, Ended, Phase } from "../../skills/framework/action.ts";
import { blocked, cleanMiss, landed } from "../../skills/framework/action-instances.ts";
import { skillOf } from "../../skills/framework/menu.ts";
import type { MindReport } from "../../minds/report.ts";
import type { Running } from "../../skills/framework/skills.ts";
import { partLabel } from "../part-label.ts";

/** A front-facing body; screen left is the fighter's anatomical right. */
const HUMAN: Readonly<Record<string, string>> = {
  head: "M40 17a10 13 0 1 0 20 0a10 13 0 1 0-20 0",
  upperTrunk: "M33 34Q50 28 67 34L64 57H36Z",
  middleTrunk: "M37 60H63L61 77H39Z",
  lowerTrunk: "M39 80H61L65 96L50 101L35 96Z",
  "upperArm.right": "M29 35L35 40L24 67L15 64Z",
  "forearm.right": "M14 68L23 71L17 95L9 93Z",
  "hand.right": "M8 97L17 99L16 111L6 109Z",
  "upperArm.left": "M71 35L65 40L76 67L85 64Z",
  "forearm.left": "M86 68L77 71L83 95L91 93Z",
  "hand.left": "M92 97L83 99L84 111L94 109Z",
  "thigh.right": "M35 101L47 105L44 143L31 143Z",
  "shank.right": "M31 147H43L41 182H32Z",
  "foot.right": "M31 186H42L43 196H25L25 191Z",
  "thigh.left": "M65 101L53 105L56 143L69 143Z",
  "shank.left": "M69 147H57L59 182H68Z",
  "foot.left": "M69 186H58L57 196H75L75 191Z",
};

/** A top view separates the reptile's paired legs, jaw and tail. */
const REPTILE: Readonly<Record<string, string>> = {
  trunk: "M38 59Q30 84 38 112Q50 124 62 112Q70 84 62 59Z",
  head: "M39 22Q50 10 61 22L59 43H41Z",
  jaw: "M42 46H58L55 54H45Z",
  "tail.base": "M40 121H60L55 153H45Z",
  "tail.tip": "M45 157H55L50 195Z",
  "upper.front.right": "M34 63L30 75L16 65L20 56Z",
  "lower.front.right": "M16 53L12 62L6 45L12 42Z",
  "paw.front.right": "M5 30H14L14 39L4 40Z",
  "upper.front.left": "M66 63L70 75L84 65L80 56Z",
  "lower.front.left": "M84 53L88 62L94 45L88 42Z",
  "paw.front.left": "M95 30H86L86 39L96 40Z",
  "upper.hind.right": "M34 99L32 111L18 123L12 114Z",
  "lower.hind.right": "M12 119L19 128L13 145L6 142Z",
  "paw.hind.right": "M4 147H14L13 157H3Z",
  "upper.hind.left": "M66 99L68 111L82 123L88 114Z",
  "lower.hind.left": "M88 119L81 128L87 145L94 142Z",
  "paw.hind.left": "M96 147H86L87 157H97Z",
};

/** Every body diagram, each a path by segment name. */
const DIAGRAMS: readonly Readonly<Record<string, string>>[] = [HUMAN, REPTILE];

/** Each segment of `spec` as its body's diagram draws it: its name, its label and its path. */
export function damageDiagram(spec: BodySpec): readonly { readonly name: string; readonly label: string; readonly path: string }[] {
  // The diagram that draws every segment the body has: a body family is drawn by its segments, not its name.
  const paths = DIAGRAMS.find(diagram => spec.segments.every(segment => Object.hasOwn(diagram, segment.name)));
  return spec.segments.map(segment => {
    const path = paths?.[segment.name];
    if (!path) throw new Error(`No damage diagram part for ${spec.model}/${segment.name}`);
    return { name: segment.name, label: partLabel(segment.name), path };
  });
}

/**
 * **Each part of `fighter` as its diagram shades it**: a limb's parts by the limb's bar, every
 * other part by the body's life (`Pool`); a part flashes when a blow of `blows` wounds it or
 * takes it off.
 */
function damageReadout(fighter: Fighter, blows: () => readonly LandedBlow[]) {
  const { pool } = fighter;
  const parts = damageDiagram(fighter.built.spec).map(({ name }) => ({
    name,
    limb: pool.limbOf(name),
    remaining: 1,
    attached: true,
    crippled: false,
    flashUntil: -Infinity,
  }));
  const byName = new Map(parts.map((part) => [part.name, part]));
  let read = 0;
  let changed = true;
  let snapshot: FighterReading["parts"] = [];
  return { read(): FighterReading["parts"] {
    if (changed) {
      snapshot = parts.map(part => ({ ...part }));
      changed = false;
    }
    return snapshot;
  }, sample(time: number): void {
    const landed = blows();
    read = Math.min(read, landed.length);
    for (; read < landed.length; read++) for (const side of woundedIn(landed[read]!)) {
      if (side.fighter === fighter.id && side.wound.life > 0) {
        for (const name of [side.segment, ...side.wound.cut]) byName.get(name)!.flashUntil = time + .6;
        changed = true;
      }
    }
    const life = pool.bar();
    for (const part of parts) {
      const limb = part.limb === null ? null : pool.limb(part.limb);
      const remaining = limb ? limb.bar / limb.full : life;
      const attached = pool.attached(part.name);
      const crippled = limb?.crippled ?? false;
      if (part.remaining !== remaining || part.attached !== attached || part.crippled !== crippled) {
        part.remaining = remaining;
        part.attached = attached;
        part.crippled = crippled;
        changed = true;
      }
    }
  } };
}

/** Where an action stands, for a readout to mark: its phase while it runs, then how it ended (`ending`). */
type FeedState = Phase | "contact" | "blocked" | "missed" | "over";

/**
 * A feed entry is an action's: it persists through the action's updates, and its age starts at
 * termination. It names its skill (its executor's kind, `skillOf` its mind's kit), the limb it
 * uses and where it stands (`FeedState`), for a readout that draws it.
 */
interface FeedEntry {
  readonly key: string;
  readonly label: string;
  readonly skill: string;
  readonly limb: string;
  state: FeedState;
  detail: string;
  active: boolean;
  time: number;
}

/** Terminal labels report contact facts independently of the damage pool. */
function result(record: Ended): string {
  const contact = landed(record) ? "Contact" : blocked(record) ? "Blocked" : null;
  switch (record.ending.kind) {
    case "completed": return contact ?? (cleanMiss(record) ? "Missed" : "Completed");
    case "cancelled": return contact ? `${contact} · cancelled` : "Cancelled";
    case "interrupted": return contact ? `${contact} · interrupted` : "Interrupted";
    case "lost": return contact ? `${contact} · lost control` : "Lost control";
    case "stalled": return contact ? `${contact} · stalled` : "Stalled";
    case "refused": return "Refused";
    default: {
      const never: never = record.ending.kind;
      throw new Error(`Unknown ending ${never}`);
    }
  }
}

/** How an ended action is marked: by its contact, whatever ended it; a miss where it ran its course and met nothing. */
const ending = (record: Ended): FeedState => landed(record) ? "contact" : blocked(record) ? "blocked"
  : record.ending.kind === "completed" && cleanMiss(record) ? "missed" : "over";

const title = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const actionLabel = (action: Pick<ActionStatus, "action" | "effector">) => `${title(action.action)} · ${partLabel(action.effector)}`;

/**
 * A bounded presentation history of a mind's actions reads reports after every step and never
 * writes to them. What its body does between them is no line of it: the skills always on show
 * that as they run (`FighterReading.now`).
 */
function actionFeed() {
  const state = { entries: [] as FeedEntry[], sequence: 0, time: -Infinity };
  const reset = () => {
    state.entries.length = 0;
    state.sequence = 0;
    state.time = -Infinity;
  };
  const prune = (time: number) => {
    for (let i = state.entries.length - 1; i >= 0; i--) {
      const entry = state.entries[i]!;
      if (!entry.active && time - entry.time >= 6) state.entries.splice(i, 1);
    }
  };
  return { reset,
    sample(report: Pick<MindReport, "actions" | "ended" | "kit"> | undefined, time: number): void {
      if (time < state.time) reset();
      state.time = time;
      prune(time);
      if (!report) return;
      // The skill an action is by, whose part has its picture: its kit's, else the action's own name.
      const skill = (action: string): string => skillOf(report.kit ?? [], action) ?? action;
      for (const action of report.actions ?? []) {
        const key = `action:${action.id}`;
        let entry = state.entries.find(row => row.key === key);
        if (!entry) {
          entry = {
            key,
            label: actionLabel(action),
            skill: skill(action.action),
            limb: action.effector,
            state: action.phase,
            detail: "",
            active: true,
            time,
          };
          state.entries.unshift(entry);
        }
        entry.state = action.phase;
        switch (action.phase) {
          case "prepare":
            entry.detail = "Preparing";
            break;
          case "commit":
            entry.detail = "Executing";
            break;
          case "release":
            entry.detail = "Recovering";
            break;
          default: {
            const never: never = action.phase;
            throw new Error(`Unknown phase ${never}`);
          }
        }
      }
      for (const record of report.ended ?? []) {
        if (record.sequence <= state.sequence) continue;
        state.sequence = record.sequence;
        if (record.ending.kind === "refused") continue;
        const key = `action:${record.id}`;
        const entry = state.entries.find(row => row.key === key);
        if (entry) {
          entry.active = false;
          entry.time = record.ended;
          entry.detail = result(record);
          entry.state = ending(record);
        }
        else if (time - record.ended < 6) {
          state.entries.unshift({
            key,
            label: actionLabel(record),
            skill: skill(record.action),
            limb: record.effector,
            state: ending(record),
            detail: result(record),
            time: record.ended,
            active: false,
          });
        }
      }
    },
    read(time: number): FeedLine[] {
      prune(time);
      return state.entries.slice(0, 5).map(entry => ({ ...entry,
        opacity: entry.active ? 1 : Math.max(0, Math.min(1, (6 - (time - entry.time)) / 2)) }));
    },
  };
}

/** A line of a fighter's feed as its HUD shows it (`actionFeed`'s `read`): an entry, and how opaque it is drawn. */
interface FeedLine extends FeedEntry {
  readonly opacity: number;
}

/** A part of a fighter's diagram as its HUD shades it (`FighterReading.parts`). */
interface PartReading {
  readonly name: string;
  readonly limb: string | null;
  readonly remaining: number;
  readonly attached: boolean;
  readonly crippled: boolean;
  readonly flashUntil: number;
}

/**
 * **What a fighter's HUD shows at a moment** (`fighterReading`), plain data a worker sends: each
 * part's health, a fraction, whether it is attached, and until when it flashes, s; the recent
 * actions; the skills always on that run now (`Running`: its gait, its guard), none while its mind
 * does not command its body; and whether its mind reports at all.
 */
export interface FighterReading {
  /**
   * Each part: the limb it is in (null for none), what is left of that limb's bar or of the body's
   * life, whether it is on, whether its limb is crippled, and until when it flashes.
   */
  readonly parts: readonly PartReading[];
  readonly feed: readonly FeedLine[];
  readonly now: readonly Running[];
  readonly reports: boolean;
}

/** A fighter's readings as its world steps (`fighterReading`). */
export interface FighterReader {
  /** Sample at `time`, the bout's s; the actions too where `actions` (a feed stopped samples none). */
  sample(time: number, { actions }: { readonly actions: boolean }): void;
  read(time: number): FighterReading;
}

/**
 * `fighter`'s damage, by its pool and the blows of `blows`, and its recent actions, sampled after
 * each step (`sample`) and read as its HUD shows them (`read`).
 */
export function fighterReading(fighter: Combatant, blows: () => readonly LandedBlow[]): FighterReader {
  const damage = damageReadout(fighter, blows);
  const history = actionFeed();
  return {
    sample(time, { actions }) {
      damage.sample(time);
      if (actions) history.sample(fighter.minded.report, time);
    },
    read(time) {
      return {
        parts: damage.read(),
        feed: history.read(time),
        now: commandsBody(fighter.body) ? fighter.minded.report?.running ?? [] : [],
        reports: !!fighter.minded.report,
      };
    },
  };
}
