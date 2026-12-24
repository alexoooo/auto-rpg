import { deepFreeze } from "../../core/state.ts";
import { BACK_STEP_HELD, BACK_STEP_PART, BACK_STEP_SECONDS } from "../../skills/locomotion/back-step/index.ts";
import { explicitEntry, type CommanderConfig } from "./kind.ts";
import { direction, distance } from "./goals.ts";
import type { Orders } from "../orders.ts";
import type { ExplicitCommander, ExplicitMemberView, MemberReport, SensedBody, TeamDecision, ExplicitTeamView } from "./team.ts";

/**
 * **The sway Commander's config**: within `set` m of its foe a member is ordered the gait `set`
 * (its carriage), and out of it again `SET_OFF` beyond; within `range` m and no nearer than `near`
 * it is ordered the back step (`Orders.skill`) for `seconds` s, or until it ends where its variation is over then
 * (`BACK_STEP_HELD`), then stands `rest` s before it may be again;
 * while ordered it, with its foe beyond `follow` m, it is ordered a walk toward it (none where 0).
 * Where it `fight`s the member is its own mind's but while it sways, and the sway is ordered
 * firm (`Orders.firm`), carried out before anything its mind would choose; it does not where its
 * config leaves `fight` out.
 */
interface SwayConfig extends CommanderConfig {
  readonly kind: "sway";
  readonly range: number;
  readonly near: number;
  readonly seconds: number;
  readonly rest: number;
  readonly set: number;
  readonly follow: number;
  readonly fight?: boolean;
}

/** How far beyond its `set` range a member is ordered out of its carriage, m. */
const SET_OFF = .5;

/**
 * A member's sway: waiting for its foe in range, ordered the back step, or standing its rest; since
 * when, s; whether it is ordered its carriage.
 */
interface Swaying {
  phase: "waiting" | "going" | "resting";
  since: number;
  set: boolean
}

/** The back step's kind, what an order names. */
const BACK_STEP = BACK_STEP_PART.defaults.kind;

/** Whether `member`'s back step is one over as its action ends (`BACK_STEP_HELD`), and one of its has ended since `since`, s. */
function stepped(member: ExplicitMemberView, since: number): boolean {
  const own = member.kit?.find((entry) => entry.kind === BACK_STEP);
  if (!own || BACK_STEP_HELD[own.variation ?? BACK_STEP] !== null) return false;
  return member.ended?.some((one) => one.action === own.action && one.ended > since) ?? false;
}

/**
 * **Swaying members**: what the back step's drill leads its defender by. Each faces the nearest
 * foe fighting, standing and striking nothing; in its carriage within `set` m of it; and ordered
 * the back step when that foe comes within `range` m (`SwayConfig`), so the sway is begun on the
 * foe's range before a punch. The gait named is the member's own (`MoveConfig.gaits`).
 */
function swayCommander(config: Required<SwayConfig>): ExplicitCommander {
  const state = { targets: {} as Record<string, string | null>, members: {} as Record<string, Swaying> };
  return {
    state,
    hear() {},
    decide(view: ExplicitTeamView): TeamDecision {
      const orders = new Map<string, Orders>();
      for (const member of view.members) {
        let foe: SensedBody | null = null;
        let apart = Infinity;
        for (const other of view.others) {
          if (!other.fighting) continue;
          const d = distance(member.at, other.at);
          if (d < apart) {
            foe = other;
            apart = d;
          }
        }
        state.targets[member.id] = foe?.id ?? null;
        const sway = state.members[member.id] ??= { phase: "waiting", since: view.time, set: false };
        if (!sway.set && apart <= config.set) sway.set = true;
        else if (sway.set && apart > config.set + SET_OFF) sway.set = false;
        if (sway.phase === "waiting" && apart <= config.range && apart >= config.near) {
          sway.phase = "going";
          sway.since = view.time;
        }
        else if (sway.phase === "going" && (view.time >= sway.since + config.seconds || stepped(member, sway.since))) {
          sway.phase = "resting";
          sway.since = view.time;
        }
        else if (sway.phase === "resting" && view.time >= sway.since + config.rest) sway.phase = "waiting";
        if (config.fight && sway.phase !== "going") {
          orders.set(member.id, { face: null });
          continue;
        }
        const going = sway.phase === "going";
        const toward = foe ? direction(member.at, foe.at) : null;
        const following = toward && going && config.follow > 0 && apart > config.follow;
        orders.set(member.id, {
          move: following ? { kind: "direct", direction: toward } : null,
          face: toward,
          ...(sway.set ? { gait: "set" } : {}),
          ...(going ? { skill: BACK_STEP } : {}),
          ...(config.fight ? { firm: true } : {}),
        });
      }
      return { orders, looked: true };
    },
    idle() { return false; },
    report(member: string): MemberReport {
      const task = state.members[member]?.phase === "going" ? "swaying" : "standing";
      return { target: state.targets[member] ?? null, task, drill: null, forced: false, selected: false };
    },
    get notice() { return ""; },
  };
}

/**
 * The sway Commander's settings as the back step's drill reads best: in the carriage within 3 m,
 * the sway at 1.05 m held as its Option holds it (`BACK_STEP_SECONDS`), 0.3 s between.
 */
const SWAY_DEFAULTS = deepFreeze<Required<SwayConfig>>({
  kind: "sway", range: 1.05, near: 0, seconds: BACK_STEP_SECONDS.held, rest: .3, set: 3, follow: 0, fight: false,
});

/** The keys of a sway config that are numbers. */
const SWAY_KEYS = ["range", "near", "seconds", "rest", "set", "follow"] as const;

/** **Sway** (`swayCommander`): what the back step's evaluation leads its subject by. It leads no side of a Crypt run. */
/** Whether `value` is a number from 0 to 6, as each of a sway's numbers is (`SWAY_KEYS`). */
const swayNumber = (value: unknown): boolean => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 6;

export const SWAY = explicitEntry<SwayConfig>({
  label: "Sway", sides: [], defaults: SWAY_DEFAULTS,
  keys: { kind: true, range: true, near: true, seconds: true, rest: true, set: true, follow: true, fight: true },
  faults: (config) => [
    ...SWAY_KEYS.filter((key) => !swayNumber(config[key])).map((key) => `${key}: a number from 0 to 6`),
    ...config.fight === undefined || typeof config.fight === "boolean" ? [] : ["fight: true or false"],
  ],
  create: (_host, config) => swayCommander({ ...SWAY_DEFAULTS, ...config }),
});
