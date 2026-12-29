import type { Situation } from "../contract/situation.ts";
import type { Ask, Terms } from "../contract/terms.ts";

/**
 * **A rule a walk picks its gait by** (`WalkConfig.picks`), where its body has several: its name on the page, and how
 * good going from `at` as `terms` price it is by it, the `way`th of its legs' gaits, asked as `ask` says. The gait of the
 * greatest takes the way, the sooner there where two are level.
 */
interface GaitRule {
  readonly label: string;
  value(at: Situation, terms: Terms, ask: Ask, way: number): number;
}

/**
 * **The rules a walk may pick its gait by**: `quickest`, the one there soonest; `worth`, the one worth most to the
 * chooser with what is on offer where it arrives (`Ask.worth`), the soonest where nothing is searched; `first`, the first
 * of its legs' that goes the way, a walk where they have one: a run is then left to orders (`followOrders`).
 */
export const GAIT_RULES = Object.freeze({
  quickest: Object.freeze({ label: "The quickest there", value: (_at: Situation, terms: Terms) => -terms.duration }),
  worth: Object.freeze({
    label: "What going by it is worth",
    value: (at: Situation, terms: Terms, ask: Ask) => ask.worth ? ask.worth(at, terms) : -terms.duration,
  }),
  first: Object.freeze({ label: "Its first, a walk", value: (_at: Situation, _terms: Terms, _ask: Ask, way: number) => -way }),
} satisfies Readonly<Record<string, GaitRule>>);
export type GaitRuleName = keyof typeof GAIT_RULES;

/** The rule a walk's config that names none picks by. */
export const GAIT_RULE: GaitRuleName = "quickest";
