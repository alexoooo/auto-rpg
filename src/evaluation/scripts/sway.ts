import { deepFreeze } from "../../core/state.ts";
import { BACK_STEP_HELD, BACK_STEP_PART, BACK_STEP_SECONDS } from "../../skills/locomotion/back-step/index.ts";
import { direction } from "../../minds/command/goals.ts";
import { scriptEntry, type OrderScript, type ScriptBody, type ScriptConfig } from "../../game/arena/order-script.ts";
import { nearestFoe } from "./nearest.ts";

/**
 * **A sway's config**: within `set` m of its foe the body is ordered the gait `set`
 * (its carriage), and out of it again `SET_OFF` beyond; within `range` m and no nearer than `near`
 * it is ordered the back step (`Orders.skill`) for `seconds` s, or until it ends where its variation is over then
 * (`BACK_STEP_HELD`), then stands `rest` s before it may be again;
 * while ordered it, with its foe beyond `follow` m, it is ordered a walk toward it (none where 0).
 * Where it `fight`s the body is its own mind's but while it sways, and the sway is ordered
 * firm (`Orders.firm`), carried out before anything its mind would choose; it does not where its
 * config leaves `fight` out.
 */
interface SwayConfig extends ScriptConfig {
  readonly kind: "sway";
  readonly range: number;
  readonly near: number;
  readonly seconds: number;
  readonly rest: number;
  readonly set: number;
  readonly follow: number;
  readonly fight?: boolean;
}

/** How far beyond its `set` range the body is ordered out of its carriage, m. */
const SET_OFF = .5;

/**
 * The body's sway: waiting for its foe in range, ordered the back step, or standing its rest; since
 * when, s; whether it is ordered its carriage.
 */
interface Swaying {
  phase: "waiting" | "going" | "resting";
  since: number;
  set: boolean
}

/** The back step's kind, what an order names. */
const BACK_STEP = BACK_STEP_PART.defaults.kind;

/** Whether `body`'s back step is one over as its action ends (`BACK_STEP_HELD`), and one of its has ended since `since`, s. */
function stepped(body: ScriptBody, since: number): boolean {
  const own = body.kit?.find((entry) => entry.kind === BACK_STEP);
  if (!own || BACK_STEP_HELD[own.variation ?? BACK_STEP] !== null) return false;
  return body.ended?.some((one) => one.action === own.action && one.ended > since) ?? false;
}

/**
 * **Swaying**: what the back step's drill orders its defender. It faces the nearest
 * foe fighting, standing and striking nothing; in its carriage within `set` m of it; and ordered
 * the back step when that foe comes within `range` m (`SwayConfig`), so the sway is begun on the
 * foe's range before a punch. The gait named is the body's own (`MoveConfig.gaits`).
 */
function swaying(config: Required<SwayConfig>): OrderScript {
  const state: Swaying = { phase: "waiting", since: 0, set: false };
  return {
    state,
    orders(view) {
      const { body, time } = view;
      const { foe, apart } = nearestFoe(view);
      if (!state.set && apart <= config.set) state.set = true;
      else if (state.set && apart > config.set + SET_OFF) state.set = false;
      if (state.phase === "waiting" && apart <= config.range && apart >= config.near) {
        state.phase = "going";
        state.since = time;
      }
      else if (state.phase === "going" && (time >= state.since + config.seconds || stepped(body, state.since))) {
        state.phase = "resting";
        state.since = time;
      }
      else if (state.phase === "resting" && time >= state.since + config.rest) state.phase = "waiting";
      const going = state.phase === "going";
      if (config.fight && !going) return { face: null };
      const toward = foe ? direction(body.at, foe.at) : null;
      const following = toward && going && config.follow > 0 && apart > config.follow;
      return {
        move: following ? { kind: "direct", direction: toward } : null,
        face: toward,
        ...(state.set ? { gait: "set" } : {}),
        ...(going ? { skill: BACK_STEP } : {}),
        ...(config.fight ? { firm: true } : {}),
      };
    },
    get status() { return { phase: state.phase, reason: "" }; },
  };
}

/**
 * A sway's settings as the back step's drill reads best: in the carriage within 3 m,
 * the sway at 1.05 m held as its Option holds it (`BACK_STEP_SECONDS`), 0.3 s between.
 */
const SWAY_DEFAULTS = deepFreeze<Required<SwayConfig>>({
  kind: "sway", range: 1.05, near: 0, seconds: BACK_STEP_SECONDS.held, rest: .3, set: 3, follow: 0, fight: false,
});

/** The keys of a sway config that are numbers. */
const SWAY_KEYS = ["range", "near", "seconds", "rest", "set", "follow"] as const;

/** Whether `value` is a number from 0 to 6, as each of a sway's numbers is (`SWAY_KEYS`). */
const swayNumber = (value: unknown): boolean => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 6;

/** **Sway** (`swaying`): what the back step's evaluation orders its subject. */
export const SWAY = scriptEntry<SwayConfig>({
  defaults: SWAY_DEFAULTS,
  keys: { kind: true, range: true, near: true, seconds: true, rest: true, set: true, follow: true, fight: true },
  faults: (config) => [
    ...SWAY_KEYS.filter((key) => !swayNumber(config[key])).map((key) => `${key}: a number from 0 to 6`),
    ...config.fight === undefined || typeof config.fight === "boolean" ? [] : ["fight: true or false"],
  ],
  create: (config) => swaying({ ...SWAY_DEFAULTS, ...config }),
});
