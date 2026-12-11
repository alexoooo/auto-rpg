import { ARRIVED } from "../../../skills/framework/movement.ts";
import { GUARD_RESOURCE, type Resource, type TargetRef, LEGS } from "../../../skills/framework/action.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { legsReadiness } from "../../../skills/locomotion/shared/locomotion.ts";
import { facedHands } from "../../../core/bodies/items/carried.ts";
import type { Cover } from "../../../skills/framework/intent.ts";
import { along, AS_ASKED, AS_IS, LAIN, leavingBy, NO_BLOW, PRESSED, STAYS, STILL, UNMOVED, upOrDown } from "./outcomes.ts";
import { asking, blocked, PLAIN_OPTION, READY, standing, NOTHING, WHOLE } from "./readiness.ts";
import type { Ask, Terms, TermSources } from "../contract/terms.ts";
import type { Option, Site, Status } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import { inReach, threatened } from "../situation/reach-memory.ts";
import { startOf } from "../situation/start.ts";
import { CLINCH_FALLS } from "../predictions/by-hand.ts";
import type { Walker } from "../contract/context.ts";
import type { Falling } from "../contract/predictors.ts";
import { atan2, hypot } from "../../../core/math/real.ts";

/**
 * **A way of holding** (`holding`): what of the blow coming gets through it, in life, and where
 * each answer of its price comes from, lying and standing (`TermSources`).
 */
export interface HoldingWay {
  coming(at: Situation): number;
  readonly lying: TermSources;
  readonly standing: TermSources;
}

/**
 * **Holding as the body is** (`HoldingWay`): the whole blow coming gets through. A hold runs for the
 * time it is asked to and throws no blow. Standing, what it takes is the focus's pressure; lying,
 * what a second down costs. Lying, it moves nothing. Standing, its falls are as the Mind's say
 * (`Falling`), the clinch's where nothing measured them.
 */
export const PLAIN: HoldingWay = Object.freeze({
  coming: (at: Situation) => at.predictions.danger.life,
  lying: Object.freeze({ duration: AS_ASKED, dealt: NO_BLOW, taken: LAIN, leaves: STAYS }),
  standing: Object.freeze({ duration: AS_ASKED, dealt: NO_BLOW, taken: PRESSED, leaves: CLINCH_FALLS }),
});

/**
 * **Holding the body as it is at `at`** for the seconds `ask` gives (`Ask.until`, none unless
 * given), in the way `way` says (`HoldingWay`; as the body is, `PLAIN`, unless given), through what
 * that lets of the blow coming:
 * down, each second costing what a second down in its posture costs (`Predictions.down`),
 * leaving it where it lies; standing, under the focus's pressure where it stands (`threatened`),
 * read with the body still, as holding leaves it, the focus moving as it moves (`startOf`): what
 * the body was going at is not carried through a hold; and its chance of falling as `falls` says
 * (`Falling`, where the body stands), lying where a fall leaves it (`upOrDown`).
 */
export function holding(at: Situation, ask: Ask, falls: Falling, way: HoldingWay = PLAIN): Terms {
  const seconds = ask.until ?? 0;
  const coming = way.coming(at);
  if (at.down) {
    return {
      duration: seconds,
      dealt: 0,
      orders: 0,
      taken: coming + at.predictions.down(at.posture).rate * seconds,
      outcomes: UNMOVED,
      from: way.lying,
    };
  }
  const still = startOf({ focus: at.focus, where: at.where, velocity: STILL });
  return {
    duration: seconds,
    dealt: 0,
    orders: 0,
    taken: coming + threatened(at, seconds, still),
    outcomes: upOrDown(AS_IS, falls.chance(at, seconds, null), falls.lands(at)),
    from: leavingBy(way.standing)(falls.source(at)),
  };
}

/**
 * **Rest**: the options that take a resource nothing else is worth more on (the policy's floor,
 * `Chooser`): what keeping the body as it is brings (`holding`). Each runs as long as it is held
 * (`Option.open`), never over, always yielding.
 */
const RESTING: typeof PLAIN_OPTION & Pick<Option, "status" | "begin" | "end"> = Object.freeze({
  ...PLAIN_OPTION, rest: true, open: true, status: (): Status => "yields", begin() {}, end() {},
});

/**
 * What holding asks of the legs: where they are, kept out of every fallen body's reach but the
 * focus's (`Walker.kept`), as a strike's legs and a walk to its window are, facing the focus or the
 * way the body faces (`Walker.facing`). Kept out of its focus's too, a body holding beside a foe
 * it had put down walked back until it stood 0.9 m from the foe's every segment, out of its own
 * kick's window, each time nothing was priced above holding.
 */
const still = (walk: Pick<Walker, "facing" | "kept">) => (now: Situation) => ({
  asked: walk.kept(now, { move: null, face: walk.facing(now), actions: [] }, now.focus?.id ?? null),
  holds: NOTHING,
});

/**
 * **Out of the focus's reach**, holding's site (`Site`): on the line from the focus through where
 * the body stands, where the focus's pressure reaches (`Pressure.edge`, `along`), facing the focus and
 * moving with it; none with no focus or where the body stands out of its reach.
 */
const OUT_OF_REACH: Site = Object.freeze({
  name: "the edge of the foe's reach",
  spot(at: Situation) {
    const focus = at.focus;
    return focus && inReach(at) ? { ...along(at, at.predictions.pressure.edge(at)), near: ARRIVED, velocity: focus.velocity } : null;
  },
});

/**
 * **Hold the position**, where the legs can carry the body (`legsReadiness`; on offer at a state
 * where it stands, `standing`): the legs where they are (`still`). Its site is the nearest spot out
 * of the focus's reach (`OUT_OF_REACH`), where holding costs less.
 */
export function hold(walk: Pick<Walker, "facing" | "kept">, falls: Falling): Option {
  return { ...RESTING, name: () => "hold", kind: "hold", state: {}, sites: [OUT_OF_REACH],
    entry: (now) => ({ readiness: legsReadiness(now.sight.view), claims: LEGS }),
    model: (at, _target, ask) => standing(at) ? holding(at, ask, falls) : null, step: still(walk) };
}

/**
 * **Hold at a place**, (`x`, `z`) m on the ground, where the legs can carry the body there
 * (`legsReadiness`; on offer at a state where it stands within `within` m of it, `standing`): the
 * legs where they are (`still`). Its site is the place, the body there within `within`, facing its
 * way there.
 */
export function holdAt(x: number, z: number, within: number, walk: Pick<Walker, "facing" | "kept">, falls: Falling): Option {
  const AWAY = blocked("away from its place");
  const off = (at: Situation): number => hypot(x - at.where.x, z - at.where.z);
  const site: Site = Object.freeze({ name: `(${x}, ${z})`,
    spot: (at: Situation) => ({ x, z, near: within, face: off(at) > 0 ? atan2(x - at.where.x, z - at.where.z) : at.where.face }) });
  return { ...RESTING, name: () => `hold at (${x}, ${z})`, kind: "hold at", state: {}, sites: [site],
    entry: (now) => {
      const legs = legsReadiness(now.sight.view);
      return { readiness: legs.kind !== "ready" ? legs : off(now) <= within ? READY : AWAY, claims: LEGS };
    },
    model: (at, _target, ask) => standing(at) && off(at) <= within ? holding(at, ask, falls) : null, step: still(walk) };
}

/**
 * **The hands at their guard**, where the legs can carry the body (`legsReadiness`; on offer at a
 * state where it stands, `standing`), holding it as it is (`holding`): it claims the guard
 * (`GUARD_RESOURCE`) and asks the hands for nothing, its guard the body's; each of `shields` (a hand
 * holding a covering face) between a foe's weapon and the body while one is near
 * (`Situation.ward`), as a shield's guard is held.
 */
function guard(shields: readonly string[], falls: Falling): Option {
  const covers: Record<string, Cover> = {};
  return { ...RESTING, name: () => "guard", kind: "guard", state: {},
    entry: (now) => ({ readiness: legsReadiness(now.sight.view), claims: GUARDING }),
    model: (at, _target, ask) => standing(at) ? holding(at, ask, falls) : null,
    step: (now) => {
      const asked = { move: null, face: now.sight.report.legs.heading, actions: [] };
      if (!shields.length || !now.ward) return { asked, holds: NOTHING };
      for (const hand of shields) covers[hand] = now.ward;
      return { asked: { ...asked, guard: covers }, holds: NOTHING };
    } };
}

/**
 * **The guard of a body of `spec`** (`guard`), whatever its guard: those of `covering` (the hands
 * its guard covers with, `GuardPart.covers`) holding a covering face its shields (`facedHands`);
 * a body without them holds its guard's posture, shielding nothing.
 */
export const guardOf = (spec: BodySpec, covering: readonly string[], falls: Falling): Option =>
  guard(facedHands(spec).filter((hand) => covering.includes(hand)), falls);

/** What a guard's Options claim: the guard (`GUARD_RESOURCE`). */
export const GUARDING: readonly Resource[] = Object.freeze([GUARD_RESOURCE]);

/** A brace's target: none; the body acts on itself. */
const HERE: TargetRef = deepFreeze({ kind: "point", at: [0, 0, 0] });

/**
 * **Brace**, where the legs cannot carry the body (`legsReadiness`; on offer at a state where it is
 * down): the whole body, facing the way it faces, held by `by` (an action of the body's and the
 * effector it is asked on, which holds the whole body while it lies: the ground's brace) where it
 * has one, else asked for nothing; priced as lying where it lies (`holding`). Its memory is the
 * instance it asks.
 */
export function brace(by: { readonly action: string; readonly effector: string } | null, falls: Falling): Option {
  const STANDING = blocked("the legs carry the body");
  const state = { id: null as number | null };
  return { ...RESTING, name: () => "brace", kind: "brace", state,
    begin() { state.id = null; }, end() { state.id = null; },
    entry: (now) => ({ readiness: legsReadiness(now.sight.view).kind === "ready" ? STANDING : READY, claims: WHOLE }),
    model: (at, _target, ask) => at.down ? holding(at, ask, falls) : null,
    step(now) {
      if (!by) return { asked: { move: null, face: now.sight.report.legs.heading, actions: [] }, holds: NOTHING };
      state.id ??= now.sight.actions.instance();
      const asked = {
        move: null,
        face: now.sight.report.legs.heading,
        actions: [{ id: state.id, action: by.action, effector: by.effector, target: HERE }],
      };
      return { asked, holds: asking(now, asked) };
    } };
}
