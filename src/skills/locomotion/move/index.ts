import { varied, type Varied } from "../../framework/variations.ts";
import type { Body } from "../../../control/body.ts";
import type { Gait, Legs, Locomotion } from "../../framework/locomotion-part.ts";
import { ALL_MET, LEGS_FIELDS, fieldsOf, maskOf, setIn, type GaitName } from "../../framework/skill.ts";
import { standsOn } from "../../../core/bodies/spec/body.ts";
import { choice } from "../../../parts/fields.ts";
import type { LocomotionPart } from "../../framework/locomotion-part.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import type { PartLookup } from "../../../parts/lookup.ts";
import { deepFreeze } from "../../../core/state.ts";
import { gaitChoices, gaitNamed, stockGaits } from "./gaits.ts";
import { move, type MoveGait } from "../shared/move.ts";

/**
 * The legs a body gets about by (`move`): by the gait its legs goal names (`LegsGoal.gait`), the
 * square fighting step where it names none.
 */
export const GOING: MoveConfig = deepFreeze({ kind: "move", otherwise: "square" });

/**
 * **Move** (`move`, `skills/locomotion/shared/move.ts`): of its gaits (`gaits`, the stock ones, `stockGaits`, where
 * it names none), the one its legs goal names, or `otherwise`'s.
 */
export interface MoveConfig extends Varied {
  readonly kind: "move";
  readonly gaits?: readonly Gait[];
  readonly otherwise: GaitName;
}

/** **The gaits Move walks by** (`MoveConfig.gaits`): its own, else the stock ones among `parts` (`stockGaits`). */
const gaitsOfMove = (config: MoveConfig, parts: PartLookup): readonly Gait[] => config.gaits ?? stockGaits(parts);

/**
 * The gaits `config` walks by, each once: `otherwise`'s first, then every other of its gaits, which
 * a legs goal may name; a name none of them has left out.
 */
const gaitsOf = (config: MoveConfig, parts: PartLookup): readonly Gait[] => {
  const gaits = gaitsOfMove(config, parts);
  return [...new Set([config.otherwise, ...gaits.map((gait) => gait.name)])].flatMap((name) => gaitNamed(gaits, name) ?? []);
};

/** What is wrong with `config`'s gaits: a name empty or twice, legs that name no kind, or `otherwise` naming a gait it does not have. */
function gaitFaults(config: MoveConfig, parts: PartLookup): readonly string[] {
  const gaits = gaitsOfMove(config, parts);
  const faults: string[] = [];
  if (config.gaits !== undefined && !Array.isArray(config.gaits)) faults.push("gaits: a list of named gait parts");
  if (faults.length) return faults;
  if (!Array.isArray(gaits) || gaits.length === 0) return ["move: a gait to walk by"];
  const names = new Set<string>();
  for (const gait of gaits) {
    if (typeof gait?.name !== "string" || gait.name.length === 0) {
      faults.push("move: a gait with no name");
      continue;
    }
    if (names.has(gait.name)) faults.push(`move: two gaits called ${JSON.stringify(gait.name)}`);
    names.add(gait.name);
    if (typeof gait.legs?.kind !== "string") faults.push(`move: gait ${JSON.stringify(gait.name)}'s legs, a gait part's config`);
  }
  if (!names.has(config.otherwise)) faults.push(`move: no gait called ${JSON.stringify(config.otherwise)}`);
  return faults;
}

/** **Legs with no gait**: they drive nothing, and say every field of a legs goal unmet. */
function idleLegs(body: Body): Locomotion {
  const state = { unmet: { ...ALL_MET } };
  const all = maskOf(LEGS_FIELDS);
  return { state, supports: (body.built.spec.ends ?? []).filter(standsOn).map(end => end.name),
    lower: 0, stops: [], slows: [], envelope: null, gaits: [], limitsOf: () => null,
    pace: null, reference: null, turnsOnto: false, placed: null, leaves: [], gait: null,
    get heading() { return body.view.legs.facing; }, get unmet() { return state.unmet; }, resume() {},
    goal(_view, goal) {
      state.unmet.fields = fieldsOf(setIn(goal, all));
      return { kind: "drive", posture: {}, pushes: [] };
    },
  };
}

/** Move's variations: move. */
const VARIATIONS = {
  move(body: Body, config: MoveConfig, legs: Legs): Locomotion {
    const walked = gaitsOf(config, legs.parts)
      .filter(gait => legs.parts.of("gait", gait.legs).fits(body.built.spec, gait.legs, legs.parts) === null);
    const built = new Map<string, Locomotion>();
    if (walked.length === 0) return idleLegs(body);
    const made = walked.map((gait): MoveGait => {
      const of: PartConfig = gait.legs;
      const key = JSON.stringify(of);
      if (!built.has(key)) built.set(key, legs.make(body, of));
      return { name: gait.name, legs: built.get(key)! };
    });
    // A gait whose legs go by gaits by name of their own, but not by it, is passed over.
    const gaits = made.filter((gait) => gait.legs.gaits === null || gait.legs.gaits.includes(gait.name));
    if (gaits.length === 0) return idleLegs(body);
    return move(gaits, Math.max(0, gaits.map((gait) => gait.name).indexOf(config.otherwise)));
  },
};

/**
 * **Move** (`move`): the legs of the gait it goes by, so it holds that gait's envelope and stops at
 * its stopping; idle legs where the body holds none of its gaits (`idleLegs`). Its gaits are made once for each complete configuration. Its
 * gaits are config (`MoveConfig.gaits`): a new gait is an entry, its legs any gait part's config (`GaitPart`).
 */
export const MOVE_PART = deepFreeze<LocomotionPart<MoveConfig>>({
  role: "locomotion", label: "Move", defaults: GOING, keys: { kind: true, variation: true, gaits: true, otherwise: true },
  fields: [choice<MoveConfig, "otherwise">("otherwise", "Otherwise", gaitChoices, { checks: false })],
  slots: [],
  // A gait of its own list the body does not fit is passed over, as a stock one is: it walks by those that fit (`fits`).
  children: config => Array.isArray(config.gaits)
    ? config.gaits.map((gait, i) => ({ path: ["gaits", i, "legs"], role: "gait", config: gait?.legs, picked: true as const }))
    : [],
  // The stock gaits' legs, where it names no gaits of its own.
  supplies: (config, parts) => config.gaits == null ? stockGaits(parts).map((gait) => ({ role: "gait" as const, config: gait.legs })) : [],
  ...varied({
    skill: "move",
    label: "move",
    variations: VARIATIONS,
    of: (body, config) => [body.built.spec, config],
    fits: [],
  }),
  faults: gaitFaults,
  gaits: (config, _spec, parts) => gaitsOfMove(config, parts),
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../config.ts" {
  interface LocomotionConfigs {
    readonly "move": MoveConfig;
  }
}
