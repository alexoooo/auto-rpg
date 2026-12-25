import { atan2, cos, hypot, sin } from "../../core/math/real.ts";
import {
  approachPace, arrivedIn, settledAt, straightSpot, widened, windowArrival, windowHolds, windowNear,
} from "../../skills/intent/action-window.ts";
import { directMovement, SWAY } from "../../skills/framework/movement.ts";
import { isRegion, type Orders } from "../../minds/orders.ts";
import type { ActionStatus, Readiness, Region, Window } from "../../skills/framework/action.ts";
import { covers, skillOf, type KitEntry, type MenuEntry, type Spot } from "../../skills/framework/menu.ts";
import { deepFreeze } from "../../core/state.ts";
import { hold, letGo, stillHeld, unheld } from "../../control/held.ts";
import { scriptEntry, type OrderScript, type ScriptBody, type ScriptConfig, type ScriptStatus } from "../../game/arena/order-script.ts";
import { nearestFoe } from "./nearest.ts";

/**
 * **A drill's config**: one skill with one limb at one region of the nearest foe, asked
 * once; where it leaves one of the three out, the first choice of its body's menu that fits the
 * rest and could start or be walked to, kept once taken. It stands `after` s; with `approach`, walks
 * its way off the line to the foe, ordering the strike the first step it is ready; walks into the
 * action's window no faster than `pace` (with none, it never walks) and orders the strike once there
 * and settled, or, `walking`, the first step it is ready. With `letGo`, it orders a stand that long
 * after the action began, where the action is still before its point of no return. With `moment`,
 * it orders nothing until its body begins its `moment`th action aimed at a body, and the mind
 * fights by itself till then; from that step it carries that one on where it is the choice it asks
 * (`adopts`), else orders its own in that one's place, which the mind lets go where it can.
 */
export interface DrillConfig extends ScriptConfig {
  readonly kind: "drill";
  /** The skill, its executor's kind (`KitEntry.kind`, as an order names it, `Orders.skill`); absent, any. */
  readonly skill?: string;
  /** The limb, an effector (`hand.right`, `foot.left`); absent, any. */
  readonly limb?: string;
  /**
   * The region of the foe, a mark or a segment, which it orders where the choice offered takes it
   * (`covers`); absent, any the action aims at.
   */
  readonly region?: Region;
  /** How long it stands from its first decision, or from its moment, before it walks or orders anything else, s. */
  readonly after: number;
  /** The most speed it walks at into the action's window, m/s; absent, it stands where it is. */
  readonly pace?: number;
  /** Order the strike the first step it is ready, walking or not, rather than once settled in the window's middle. */
  readonly walking?: true;
  /**
   * How it first moves once it has stood (`Approach`), ordering the strike the first step it is
   * ready meanwhile; absent, it walks only into the window.
   */
  readonly approach?: Approach;
  /** How long after its action began it orders a stand, s, where the action is still before its point of no return; absent, never. */
  readonly letGo?: number;
  /** Which of its own body's actions aimed at another it takes the place of, from 1; absent, none: it orders from the start. */
  readonly moment?: number;
}

/**
 * **How a drill first moves its body** (`DrillConfig.approach`): `way` degrees off the
 * line to the foe, to its right (0 toward the foe, 180 away from it, 90 to its right), at
 * `speed` m/s, for `seconds` s, facing the foe.
 */
export type Approach = { readonly way: number; readonly speed: number; readonly seconds: number };

/**
 * Where a drill is: its body fighting by itself before its moment; standing first (`settling`);
 * on its approach (`going`); with no foe (`lost`); reading the ordered choice (its readiness: out of its window, waiting,
 * refused, ready); with the strike ordered (`striking`) or under way (`under way`); after
 * letting it go until it is ready again (`let go`); or after it (`done`).
 */
export type DrillPhase = "fighting" | "settling" | "going" | "lost" | Readiness["kind"] | "striking" | "under way" | "let go" | "done";

/**
 * **Where a drill is with its body** (`OrderScript.status`): its phase, and why where its choice
 * is refused, waits or is out of its window ("" where not).
 */
export interface DrillStatus extends ScriptStatus {
  readonly phase: DrillPhase;
}

/** Whether a drill in `phase` says why (`DrillStatus.reason`): where its choice is refused, waits or is out of its window. */
const saysWhy = (phase: DrillPhase): boolean => phase === "blocked" || phase === "beyond" || phase === "waiting" || phase === "position";

/** A ground heading of `angle`, rad from +z toward +x. */
const heading = (angle: number) => ({ x: sin(angle), z: cos(angle) });

/**
 * A stand where the body stands, as it faces: it asks no strike, and lets go one not yet past its
 * point of no return. A drill's orders are firm (`Orders.firm`): what it measures is the order
 * carried out, so its body's mind begins the strike it orders as soon as the skill admits it and
 * never weighs whether to.
 */
const STAND: Orders = deepFreeze({ move: null, face: null, firm: true });

/**
 * **Whether a drill asking `config`'s choice takes `action` as its own**: an action under way at a
 * body, by the skill (as `kit` has it) and limb its config names, at a region that takes its
 * config's (`covers`), each where it names one. At its moment the drill carries such an action on
 * rather than letting it go and ordering it again.
 */
function adopts(config: Pick<DrillConfig, "skill" | "limb" | "region">, action: ActionStatus, kit: readonly KitEntry[]): boolean {
  return action.target.kind === "body" && (config.skill === undefined || skillOf(kit, action.action) === config.skill)
    && (config.limb === undefined || action.effector === config.limb)
    && (config.region === undefined || covers(action.target.region, config.region));
}

/**
 * How a spot beside a body lying is held (`Held`): chosen again once that body's middle moves
 * `moved` m, or, while the walk has not yet held in its window, `rethink` s on. The menu reads its
 * spot afresh at each ask, on the side of that body the walk goes to, and a window read from where a
 * sole stands moves with each stride, which would step a body held in its window after each new
 * spot, never settled.
 */
const HELD_SPOT = Object.freeze({ moved: .3, rethink: 1 });

/** The choice a drill orders: a skill, a limb and a region. */
type Choice = { readonly skill: string; readonly limb: string; readonly region: Region };

/** **A drill** (`DrillConfig`) at work. */
function drilling(config: DrillConfig): OrderScript {
  const state = {
    phase: (config.moment === undefined ? "settling" : "fighting") as DrillPhase,
    /** Why its choice is refused or waits, as its readiness last said; "" where it is neither. */
    reason: "",
    /** When it began standing; the foe it ordered struck, the action's id and when it began, and when it let it go: null before. */
    since: null as number | null,
    struck: null as string | null,
    id: null as number | null,
    began: null as number | null,
    let: null as number | null,
    /** The actions aimed at another its body began before its moment, by id. */
    begun: [] as number[],
    /**
     * The window the ordered choice last named, whether it has walked toward it, whether it holds there, and the way it faces once it does.
     */
    window: null as Window | null, walked: false, held: false, set: null as number | null,
    /**
     * Where the menu last said the body would stand in its choice's window, where that is
     * beside a body lying, with the way round it: null where it stands straight.
     */
    spot: null as Spot | null,
    /** The spot beside a body lying as held (`HELD_SPOT`). */
    spotHeld: unheld(),
    /** The choice it orders, once the menu offers one that fits its config and could start or be walked to. */
    choice: null as Choice | null,
    /** Where its body stood at its last decision, and when: what its speed over the ground is read from. */
    last: null as { x: number; z: number; time: number } | null,
    /** How its walk into the window ends (`arrivedIn`), and since when its speed has stayed at most `SETTLED`. */
    arrival: windowArrival(),
  };
  const aimed = (body: ScriptBody): ReadonlySet<string> =>
    new Set((body.kit ?? []).filter((entry) => entry.regions.length > 0).map((entry) => entry.action));
  /** Whether its body has begun its `moment`th action aimed at another, counting those it has not. */
  const reached = (body: ScriptBody): boolean => {
    const struck = aimed(body);
    for (const action of body.actions ?? []) {
      if (struck.has(action.action) && action.target.kind === "body" && !state.begun.includes(action.id)) state.begun.push(action.id);
    }
    return state.begun.length >= (config.moment ?? 0);
  };
  /**
   * The menu's entry for its choice at `foe`, or, before it has one, the first that fits its config
   * and could start or be walked to (which it then keeps), else the first that fits.
   */
  const ordered = (body: ScriptBody, foe: string): MenuEntry | null => {
    const fits = (entry: MenuEntry, want: Partial<Choice>) => entry.foe === foe && entry.region !== null
      && (want.skill === undefined || entry.skill === want.skill)
      && (want.limb === undefined || entry.limb === want.limb)
      && (want.region === undefined || covers(entry.region, want.region));
    const menu = body.menu ?? [];
    if (state.choice) return menu.find((entry) => fits(entry, state.choice!)) ?? null;
    const open = menu.find((entry) => fits(entry, config) && (entry.readiness.kind === "ready" || entry.readiness.kind === "position"));
    if (open) state.choice = { skill: open.skill, limb: open.limb, region: config.region ?? open.region! };
    return open ?? menu.find((entry) => fits(entry, config)) ?? null;
  };
  /**
   * A stand facing `face`; beside a body lying, a stay at its spot by that body (`MovementRequest`'s
   * `by`), where a plain stand is kept off a fallen body, as near it as the window is narrow: a body
   * inside its window needs no step.
   */
  const stay = (face: number): Orders => {
    const spot = state.spot;
    const window = state.window;
    if (spot?.by === undefined || !window) return { move: null, face: heading(face) };
    return { move: { kind: "place", points: [{ x: spot.x, z: spot.z }], near: windowNear(window), by: spot.by }, face: heading(face) };
  };
  /** `orders` carried out first: what a drill measures is the order carried out. */
  const firm = (orders: Orders): Orders => ({ ...orders, firm: true });
  return {
    state,
    orders(view) {
      const { body } = view;
      const at = body.at;
      const last = state.last;
      const dt = last ? view.time - last.time : 0;
      const speed = last && dt > 0 ? hypot(at.x - last.x, at.z - last.z) / dt : 0;
      state.last = { x: at.x, z: at.z, time: view.time };
      const settled = settledAt(state.arrival, speed, view.time);
      if (state.phase === "fighting") {
        if (!reached(body)) return null;
        state.since = view.time - config.after;
        // The moment's own action, where it is the choice asked, is carried on as the drill's.
        const own = body.actions?.find((action) => action.id === state.begun[(config.moment ?? 0) - 1]);
        const skill = own ? skillOf(body.kit ?? [], own.action) : null;
        if (own && own.target.kind === "body" && skill !== null && adopts(config, own, body.kit ?? [])) {
          state.choice = { skill, limb: own.effector, region: own.target.region };
          state.struck = own.target.body;
          state.id = own.id;
          state.began = view.time;
          state.phase = "under way";
        }
      }
      state.since ??= view.time;
      const { foe } = nearestFoe(view);
      if (state.phase === "striking") {
        // The step it first sees its strike begun, it reads it as under way, a let-go included.
        const begun = body.actions?.find((action) => skillOf(body.kit ?? [], action.action) === state.choice!.skill
          && action.effector === state.choice!.limb && !state.begun.includes(action.id));
        if (begun) {
          state.id = begun.id;
          state.began = view.time;
          state.phase = "under way";
        }
        else if (!foe || ordered(body, foe.id)?.readiness.kind !== "position") return firm(strike(state.struck!, state.set));
        // An order can lose admission before it arrives: read the window again and walk back in.
      }
      if (state.id !== null) {
        const live: ActionStatus | undefined = body.actions?.find((action) => action.id === state.id);
        if (live && state.let === null) {
          const letting = config.letGo !== undefined && live.phase === "prepare" && view.time >= state.began! + config.letGo;
          if (!letting) return firm(strike(state.struck!, state.set));
          state.let = view.time;
        }
        if (!live && state.phase === "under way") state.phase = "done";
        if (state.let !== null && state.phase !== "done") {
          // Let go, it stands until the action it let go is ready again.
          state.phase = "let go";
          if (foe && ordered(body, foe.id)?.readiness.kind === "ready") state.phase = "done";
          return STAND;
        }
      }
      if (state.phase === "done") return STAND;
      if (view.time < state.since + config.after) {
        state.phase = "settling";
        return STAND;
      }
      if (!foe) {
        state.phase = "lost";
        return STAND;
      }
      const entry = ordered(body, foe.id);
      const readiness = entry?.readiness ?? { kind: "blocked" as const, reason: "no such choice on its menu" };
      const approach = config.approach;
      if (approach && view.time < state.since + config.after + approach.seconds) {
        const toward = atan2(foe.at.x - at.x, foe.at.z - at.z);
        const way = toward + approach.way * Math.PI / 180;
        if (readiness.kind === "ready") {
          state.set = toward;
          state.struck = foe.id;
          state.phase = "striking";
          return firm(strike(foe.id, toward));
        }
        state.phase = "going";
        return firm({ move: directMovement(sin(way), cos(way)), pace: approach.speed, face: heading(toward) });
      }
      state.phase = readiness.kind;
      state.reason = "reason" in readiness ? readiness.reason ?? "" : "";
      const h = body.heading ?? 0;
      const toward = atan2(foe.at.x - at.x, foe.at.z - at.z);
      if (readiness.kind === "position") state.window = readiness.window;
      if (entry?.spot) {
        const offered = entry.spot.route ? entry.spot : null;
        const drift = [{ at: [foe.at.x, foe.at.z], within: HELD_SPOT.moved }];
        const rethink = state.held ? Infinity : HELD_SPOT.rethink;
        if (!offered) {
          state.spot = null;
          letGo(state.spotHeld);
        }
        else if (!state.spot || !stillHeld(state.spotHeld, view.time, rethink, offered.by ?? "", drift, () => true)) {
          state.spot = offered;
          hold(state.spotHeld, view.time, offered.by ?? "", drift);
        }
      }
      const window = state.window;
      if (window && (readiness.kind === "position" || readiness.kind === "ready" && state.walked && !state.held && !config.walking)) {
        const within = (one: Window) => windowHolds(one, at.x, at.z, h) && speed <= one.speed;
        // Beside a body lying, the place its menu names and the way round that body; else straight into the window's middle.
        const spot: Spot = state.spot ?? straightSpot(window, at);
        const distance = hypot(spot.x - at.x, spot.z - at.z);
        const near = spot.near;
        // Arrived at its spot, the window's middle or the place beside a body lying, within the
        // spot's nearness (`arrivedIn`, `Spot.near`), it stands, and holds there once slow enough
        // inside the window, while it sways no further than `SWAY` out of it and until it stands
        // settled outside it.
        const arrived = arrivedIn(state.arrival, window, at.x, at.z, h, distance, settled, near);
        state.held = state.held ? within(widened(window, SWAY)) && !(settled && !within(window)) : arrived && within(window);
        // Held beside a body lying, it faces as its spot does; else at the foe, where its window still holds facing so, and
        // as its spot does where turning to the foe would carry the window's target out of the window (a short reach beside a leg).
        if (state.held) state.set ??= state.spot || !windowHolds(window, at.x, at.z, toward) ? spot.face : toward;
        if (config.pace === undefined || state.held || arrived) return firm(stay(state.set ?? spot.face));
        state.walked = true;
        // A place by the foe it strikes where its menu names none (`MovementRequest`'s `by`): the
        // walk there is not kept off that foe where it lies.
        const move = {
          kind: "place" as const,
          points: (spot.route ?? [spot]).map((point) => ({ x: point.x, z: point.z })),
          near,
          by: spot.by ?? foe.id,
        };
        return firm({ move, pace: approachPace(config.pace, distance), face: heading(spot.face) });
      }
      const face = state.set ?? toward;
      if (readiness.kind !== "ready" || state.walked && !settled && !config.walking) return firm(stay(face));
      state.set = face;
      state.struck = foe.id;
      state.phase = "striking";
      return firm(strike(foe.id, face));
    },
    get status() { return { phase: state.phase, reason: saysWhy(state.phase) ? state.reason : "" }; },
  };

  /** The order to strike `foe` as the drill asks, standing and facing `face` (as it stands where none). */
  function strike(foe: string, face: number | null): Orders {
    const { skill, limb, region } = state.choice!;
    return { move: null, face: face === null ? null : heading(face), foes: [foe], region, skill, limb };
  }
}

const named = (value: unknown): boolean => typeof value === "string" && value.length > 0;
/** Whether `value` is an approach (`Approach`): a finite way, a speed over nothing and a time not negative, and nothing else. */
const approachFine = (value: unknown): boolean => {
  const given = value as Partial<Approach> | null;
  return typeof given === "object" && given !== null && Object.keys(given).every((key) => ["way", "speed", "seconds"].includes(key))
    && typeof given.way === "number" && Number.isFinite(given.way) && time(given.speed) && given.speed! > 0 && time(given.seconds);
};
const time = (value: unknown): boolean => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** **A drill** (`drilling`): one skill with one limb at one region of the nearest foe. */
export const DRILL = scriptEntry<DrillConfig>({
  defaults: { kind: "drill", after: .5, pace: 1 },
  keys: {
    kind: true, skill: true, limb: true, region: true, after: true, pace: true, walking: true, approach: true, letGo: true, moment: true,
  },
  faults: (given) => {
    return [
      ...given.skill === undefined || named(given.skill) ? [] : ["skill: a skill's kind, or absent"],
      ...given.limb === undefined || named(given.limb) ? [] : ["limb: an effector, or absent"],
      ...given.region === undefined || isRegion(given.region) ? [] : ["region: a mark (high, middle, legs, any) or a segment, or absent"],
      ...time(given.after) ? [] : ["after: a finite time, s, not negative"],
      ...given.pace === undefined || time(given.pace) ? [] : ["pace: a finite speed, m/s, not negative"],
      ...given.walking === undefined || given.walking === true ? [] : ["walking: true, or absent"],
      ...given.approach === undefined || approachFine(given.approach)
        ? []
        : ["approach: a way, degrees, finite; a speed, m/s, over nothing; and a time, s, not negative"],
      ...given.letGo === undefined || time(given.letGo) ? [] : ["letGo: a finite time, s, not negative"],
      ...given.moment === undefined || Number.isSafeInteger(given.moment) && given.moment >= 1
        ? []
        : ["moment: a count from 1, of its body's actions"],
    ];
  },
  create: drilling,
});
