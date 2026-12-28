/**
 * **The Rise drill's cases**: a way up (`isWayUp`) played alone on a body (`technique.ts`), begun
 * once its entry admits the body. Rung `placed`: from each position it is begun from, placed there at
 * rest (`groundPlacement`, a seed moving its joints). Rung `moving`: as a fall leaves the body, shoved
 * off its feet toward one of six directions, a seed each. Six seeds. A rung's own protocol plays the
 * Warrior empty-handed and holding the buckler and the club (`OWN`); its `-bodies` protocol plays
 * every other body and loadout a stand-up is read on (`OTHERS`), its trials otherwise the same. Each
 * body holds the way up drilled, whether or not its character does; a way up's cases are those on a
 * body it fits.
 */
import { isWayUp, type TechniqueName } from "../../skills/recovery/shared/technique.ts";
import { HUMANOID_MODELS, type HumanoidModel } from "../../core/bodies/models.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import { REPRESENTATIVE } from "../loadouts.ts";
import type { Carried } from "../../core/bodies/items/carried.ts";
import type { GROUND_POSTURES } from "../../game/lab/ground-starts.ts";
import type { Cases, Json } from "../evaluation.ts";
import {
  readTechnique, techniquePlacement, techniqueSpec, TECHNIQUE_LIMITS, TECHNIQUE_SECONDS,
  type BuiltTechnique, type TechniqueCase, type TechniqueReading,
} from "../technique.ts";
import { type GameContext, perContext } from "../../game/context.ts";

type Posture = (typeof GROUND_POSTURES)[number];

/** A placed trial: the body, what its right hand holds and its left (empty where it names none), its start's posture and seed. */
type PlacedCondition = {
  readonly model: HumanoidModel;
  readonly held: Carried;
  readonly left?: Carried;
  readonly posture: Posture;
  readonly seed: number;
};

/** A trial after a fall: the body, what its hands hold, and the seed that picks the way it is shoved. */
type MovingCondition = { readonly model: HumanoidModel; readonly held: Carried; readonly left?: Carried; readonly seed: number };

export type RiseCondition = PlacedCondition | MovingCondition;

/** A body and what its hands hold: its right's, and its left's where that is not empty. */
type Carrier = { readonly model: HumanoidModel; readonly held: Carried; readonly left?: Carried };

/** What a rung's own protocol plays: the Warrior with nothing in its hands, and with the buckler in the left and the club in the right. */
const OWN: readonly Carrier[] = [{ model: "man", held: "empty" }, { model: "man", held: "club", left: "buckler" }];

/** `model` holding `loadout`, as a carrier. */
const carrierOf = (model: HumanoidModel, loadout: Loadout): Carrier =>
  ({ model, held: loadout.right, ...(loadout.left === "empty" ? {} : { left: loadout.left }) });

const same = (a: Carrier, b: Carrier): boolean => a.model === b.model && a.held === b.held && (a.left ?? "empty") === (b.left ?? "empty");

/**
 * What a rung's `-bodies` protocol plays: every humanoid body holding every loadout minds are rated
 * on (`REPRESENTATIVE`), but its own protocol's.
 */
const OTHERS: readonly Carrier[] = HUMANOID_MODELS.flatMap((model) => REPRESENTATIVE.map((loadout) => carrierOf(model, loadout)))
  .filter((one) => !OWN.some((own) => same(own, one)));

const SEEDS = [1, 2, 3, 4, 5, 6];

/** The positions ways up are begun from, as placed starts. */
const POSTURES: readonly Posture[] = ["back", "left", "right", "front", "fours"];

const play = (rung: string): Json => ({ drill: "rise", rung, limits: TECHNIQUE_LIMITS });

export const createRiseCases = perContext((context: GameContext) => {
  const TECHNIQUES = context.techniques;


  /** The ways up drilled, in the order registered. */
  const DRILLED: readonly TechniqueName[] = (Object.keys(TECHNIQUES) as TechniqueName[]).filter((name) => isWayUp(TECHNIQUES[name]));

  /** The way up a subject names; null where its value is none. */
  const wayUpOf = (value: Json): TechniqueName | null => {
    const record = typeof value === "object" && value !== null && !Array.isArray(value);
    const kind = record ? (value as { kind?: unknown }).kind : undefined;
    return DRILLED.find((name) => name === kind) ?? null;
  };

  /** The case a way up plays: placed, from the condition's posture; moving, shoved toward the seed's of six directions. */
  const riseCase = (technique: TechniqueName, condition: RiseCondition): TechniqueCase => ({
    model: condition.model,
    held: condition.held,
    ...(condition.left ? { left: condition.left } : {}),
    seed: condition.seed,
    start: "posture" in condition ? { kind: "placed", posture: condition.posture } : { kind: "shoved", degrees: (condition.seed - 1) * 60 },
    technique,
  });

  /** Why `value` has no case in a condition: no way up, not begun from its posture, not the body's, or its start not placed clear. */
  const faults = (value: Json, condition: RiseCondition): string[] => {
    const name = wayUpOf(value);
    if (!name) return [`a way up is one of ${DRILLED.join(", ")}`];
    if ("posture" in condition && !TECHNIQUES[name].edges.some((edge) => edge.from === condition.posture)) {
      return [`${name} is not begun from ${condition.posture}`];
    }
    const one = riseCase(name, condition);
    const refused = TECHNIQUES[name].fits(techniqueSpec(one), TECHNIQUES[name].defaults, context.catalog.partLookup);
    if (refused) return [refused];
    const placed = techniquePlacement(one);
    return "refused" in placed ? [placed.refused] : [];
  };

  type RiseCases = Cases<RiseCondition, TechniqueReading & Json, BuiltTechnique>;

  /** The rung `rung` over `conditions`. */
  const rungOf = (rung: string, conditions: readonly RiseCondition[]): RiseCases => ({
    arity: 1,
    play: play(rung),
    seconds: TECHNIQUE_SECONDS,
    conditions,
    faults,
    world: ([value], condition, engine) => ({ kind: "technique", engine, technique: riseCase(wayUpOf(value!)!, condition) }),
    read: (built) => readTechnique(built),
  });

  /** Rung `placed` on `carriers`. */
  const placed = (carriers: readonly Carrier[]): RiseCases => rungOf("placed", carriers.flatMap((carrier) =>
    POSTURES.flatMap((posture) => SEEDS.map((seed): PlacedCondition => ({ ...carrier, posture, seed })))));

  /** Rung `moving` on `carriers`. */
  const moving = (carriers: readonly Carrier[]): RiseCases =>
    rungOf("moving", carriers.flatMap((carrier) => SEEDS.map((seed): MovingCondition => ({ ...carrier, seed }))));

  /**
   * The drill's rungs, each on its own bodies and on the others (`-bodies`). A case whose start no
   * seed's draw places clear is refused before it plays.
   */
  const RISE_CASES: Readonly<Record<"placed" | "moving" | "placed-bodies" | "moving-bodies", RiseCases>> = Object.freeze({
    placed: placed(OWN),
    moving: moving(OWN),
    "placed-bodies": placed(OTHERS),
    "moving-bodies": moving(OTHERS),
  });

  return { RISE_CASES, DRILLED };
});
