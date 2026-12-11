import { BODY_RESOURCE, type Resource, hasResource, type Readiness, type TargetRef } from "../../../skills/framework/action.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Option, Asked } from "../contract/option.ts";
import type { Situation } from "../contract/situation.ts";
import { SETTLED } from "../../../skills/intent/action-window.ts";
import { hypot } from "../../../core/math/real.ts";

/** What a choice that holds nothing holds. */
export const NOTHING: readonly Resource[] = Object.freeze([]);

/** The target of an action on the body itself (a brace, a back step): none. */
export const HERE: TargetRef = deepFreeze({ kind: "point", at: [0, 0, 0] });

/** All the resources as a claim: it overlaps every other (`overlaps`). */
export const WHOLE: readonly Resource[] = Object.freeze([BODY_RESOURCE]);

/** Whether `choice` is on offer at `target` now: its entry admits. */
export const onOffer = (choice: Option, now: Situation, target: number): boolean => choice.entry(now, target).readiness.kind === "ready";

/** The targets of an Option with no choice of them (`Option.targets`): none. */
const NO_TARGETS: readonly string[] = Object.freeze([]);

/**
 * **What an Option has where its kind has nothing to say** (`Option`): no choice of targets, not
 * a rest Option, not open, never asked for firmly, no sites, no reads and no rate. A kind's
 * Option begins with these and names after them what it has.
 */
export const PLAIN_OPTION: Pick<Option, "targets" | "rest" | "open" | "bound" | "sites" | "reads" | "rate"> = Object.freeze({
  targets: NO_TARGETS, rest: false, open: false, bound: null, sites: null, reads: null, rate: null,
});

/**
 * **Whether the body stands at `at`**: not down, and borne by its feet with no rise of its own
 * holding it otherwise (`posture` standing): where an Option that begins standing is on offer.
 */
export const standing = (at: Situation): boolean => !at.down && at.posture === "standing";

/**
 * **Whether the body stands still at `at`**: its balance standing, not in a step (`stride`), and its
 * centre moving no faster than a standing body's once its sway has died out (`SETTLED`).
 */
export const still = (at: Situation): boolean => at.stride === "stand" && hypot(at.velocity.x, at.velocity.z) <= SETTLED;

/** An entry or exit that admits. */
export const READY: Readiness = Object.freeze({ kind: "ready" });

/** An entry or exit that does not admit, for `reason`: made once, as the options are. */
export const blocked = (reason: string): Readiness => Object.freeze({ kind: "blocked", reason });

/** What a step's asks hold (`SkillsActions.needs`): each blow continued, what it holds; each asked anew, what it will. */
export function asking(now: Situation, asked: Asked): readonly Resource[] {
  const held: Resource[] = [];
  for (const request of asked.actions) {
    const live = now.sight.report.actions.find((action) => action.id === request.id);
    for (const resource of live ? live.holds : now.sight.actions.needs(request.action, request.effector)) {
      if (!hasResource(held, resource)) held.push(resource);
    }
  }
  return held;
}
