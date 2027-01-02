import type { AssistCeiling } from "../core/bodies/assist.ts";
import { CONTACT_STIFFNESS } from "../core/bodies/human/tables/contact-stiffness.ts";
import { derive, si, sourced, type Quantity } from "../core/quantity.ts";
import { deepFreeze } from "../core/state.ts";

/**
 * **The fight rules, in one immutable object per mode**: what wounds, what severs, what kills and
 * how a fight ends. A rule reads its numbers from here and nowhere else, and every number says
 * where it came from, as a spec's do. An experiment passes an override
 * in and gets a new rulebook; nothing mutates one.
 *
 * The arena and the dungeon use the same rules; the mode is named so that a rule that comes to
 * differ has a place.
 */
type Mode = "arena" | "dungeon";

/**
 * How a blow wounds: something blunt arriving (a club, a fist), an edge drawn (a sword), an axe's
 * short edge, each with its own price, and a point going in (a sword's tip, a bite), which wounds
 * by its depth (`pointWound`) or its press (`pointLoadDamage`). Which one a contact is comes from
 * its physical surface; a club is `blunt`, a forward tooth is `point`.
 */
export type Mechanism = "blunt" | "edge" | "axe" | "point";

/** The mechanisms priced by the joule (`Rulebook.worth`): all but the point. */
type Priced = Exclude<Mechanism, "point">;
const PRICED: readonly Priced[] = Object.freeze(["blunt", "edge", "axe"]);

/** The groups a body's segments are in (`WoundSpec`): vital, a limb, or the trunk. */
type PartGroup = "vital" | "trunk" | "limb";

/**
 * **Which shapes a blow with a carried item is read from**: the ones the solver pushed on hardest (`pushed`), or the ones that met
 * first on the way there (`traced`, `TouchWatch.firstMet`). What the blow's energy is, is the same.
 */
export const BLOW_READINGS = Object.freeze(["pushed", "traced"] as const);
export type BlowReading = typeof BLOW_READINGS[number];

/**
 * **What a cut does to a limb's use**: its bar loses the blow's damage, and a heavy one that empties it takes the limb off (`worth`,
 * `Rulebook.severBlow`); or its bar loses what of the flesh the cut goes through, and a cut through the bone too takes the limb off
 * (`depth`, `limbCut`). The life it takes is the same.
 */
export const CUT_READINGS = Object.freeze(["worth", "depth"] as const);
export type CutReading = typeof CUT_READINGS[number];

export interface Rulebook {
  readonly mode: Mode;
  /** Which shapes a blow with a carried item is read from. */
  readonly reads: BlowReading;
  /** What a cut does to a limb's use. */
  readonly cuts: CutReading;
  /**
   * **What cutting a limb takes** (`limbCut`): its skin, for each metre of it cut, its flesh, for each square metre, and its bone, the
   * same in every limb.
   */
  readonly cutting: {
    readonly skin: Quantity<number>;
    readonly flesh: Quantity<number>;
    readonly bone: Quantity<number>;
  };
  /** **What a blow costs the body's life**, by the struck part's group: the life it takes over its damage (`src/combat/pool.ts`). */
  readonly life: Readonly<Record<PartGroup, Quantity<number>>>;
  /**
   * **A crippled limb's strength**: the share of their peak torques the muscles of every joint whose child is in it keep (`crippleLimb`).
   */
  readonly crippled: Quantity<number>;
  /**
   * **A cut that takes off a limb**, where `cuts` is `worth`: an edge's or an axe's damage at least this share of the limb's full
   * bar, with the bar left empty.
   */
  readonly severBlow: Quantity<number>;
  /** **What a cut costs**, a share of the body's full life, beside what the blow took. */
  readonly severLoss: Quantity<number>;
  /** **What a point through a part takes**, a share of the body's full life (`pointWound`), before the part's group's factor. */
  readonly through: Quantity<number>;
  /**
   * **The damage unit**: the energy of a blunt blow worth one hit point, joules. It is a round
   * number (`damage-unit`).
   */
  readonly unit: Quantity<number>;
  /**
   * What each mechanism's joule is worth against a blunt one: the blunt price over its own
   * (`MECHANISM_PRICE`), so every weapon keeps its ratio to the club. An edge's is 5.7.
   */
  readonly worth: Readonly<Record<Priced, Quantity<number>>>;
  /**
   * **The fist's threshold**, J: the joules of its share a bare hand or foot meeting a body's own
   * surface takes no wound from; it is wounded by the rest. Against an item it takes its whole share.
   * A foot has the hand's (`foot-threshold`).
   */
  readonly fist: Quantity<number>;
  /**
   * **What a blow's jolt takes from a brain's part** (`WoundSpec.brain`): beside its share, a blow
   * on it takes this many times the energy its impulse gives the part alone (`joltEnergy`), priced
   * blunt. The brain is hurt by the head's sudden motion, not by what the skin and bone store.
   */
  readonly jolt: Quantity<number>;
  /**
   * **What lies over every part, outermost first** (the skin): each layer states the energy
   * that breaches it, J, for each mechanism it stops. A point breaches them in turn and meets as
   * blunt from the first it does not breach (`pointWound`).
   */
  readonly layers: readonly Layer[];
  /** **The force a point goes in against** past the layers, N, the same in every part (`pointWound`). */
  readonly resistance: Quantity<number>;
  /**
   * **A pointed surface pressed on a body**, the same for every surface: HP = `rate` × max(0,
   * impulse − `threshold` × seconds) over a step, N and HP/(N s) (`pointLoadDamage`). A body's
   * aligned impulses are summed before the threshold, so splitting a press over more points adds
   * nothing; a carried item takes the press without passing it to its carrier; the blow is published
   * as a `load` (`LandedBlow.kind`), with its impulse and duration.
   */
  readonly pointLoad: { readonly threshold: Quantity<number>; readonly rate: Quantity<number> };
  /**
   * **What a per cent of steadiness is** (`AttributeSpec.steadiness`): the most an assist gives a
   * body for each per cent, a force in the body's own weights, which is a hundredth by the
   * meaning of a per cent, and the moment that goes with it, in its weights times a metre. Both
   * are ceilings on what the assist gives through the solver step (`Assist`), not an impulse
   * before it.
   */
  readonly steadiness: { readonly force: Quantity<number>; readonly moment: Quantity<number> };
}

/** A layer over the parts: its name and the energy that breaches it, J, for each mechanism it stops. */
interface Layer {
  readonly name: string;
  readonly breach: Readonly<Partial<Record<Mechanism, Quantity<number>>>>;
}

/** **The rules a bout may choose among**, each with its kinds: what the Arena offers, and a set of the hub's bouts is played by. */
export const BOUT_RULES = Object.freeze({ reads: BLOW_READINGS, cuts: CUT_READINGS });
export type BoutRules = Partial<Pick<Rulebook, keyof typeof BOUT_RULES>>;

/** What an experiment may set in place of a mode's rules. */
export type RulebookOverride = Partial<Omit<Rulebook, "mode">>;

/**
 * Each mechanism's price, joules per point of wound (`weapon-ratios`). Only their ratios to the
 * blunt price are read; the unit sets the scale.
 */
const MECHANISM_PRICE: Readonly<Record<Priced, Quantity<number>>> = Object.freeze({
  blunt: sourced(1134.99, "J", "weapon-ratios", "blunt 1134.99 (crushJoulesPerDamage)"),
  edge: sourced(197.96, "J", "weapon-ratios", "an edge 197.96 (cutJoulesPerDamage)"),
  axe: sourced(147.45, "J", "weapon-ratios", "an axe's edge 147.45 (chopJoulesPerDamage)"),
});

/** A knuckle's load with an even chance of injury, N. */
const KNUCKLE_INJURY = sourced(3.0, "kN", "carpanen-2019", "abstract, the metacarpophalangeal joints' axial force at 50 % risk");

const RULES: Omit<Rulebook, "mode"> = Object.freeze({
  reads: "traced",
  cuts: "worth",
  cutting: Object.freeze({
    skin: sourced(30, "J/m", "pissarenko-2020", "section 3.1, a tear's steady force, generally about 15 N; "
      + "equation 1, its work is twice that"),
    flesh: sourced(840, "J/m2", "aryeetey-2022", "abstract, muscle's fracture toughness by experiment, 0.84 kJ/m2 (sd 0.80)"),
    bone: sourced(30, "J", "okaluk-2026", "section 3.2, the least energy of an axe found to break a pig's femur whole, across its shaft"),
  }),
  life: Object.freeze({
    vital: sourced(2, "1", "life", "a blow on a vital part takes twice its damage from life"),
    trunk: sourced(1, "1", "life", "a blow on the trunk takes its damage from life"),
    limb: sourced(0.5, "1", "life", "a blow on a limb takes half its damage from life"),
  }),
  crippled: sourced(0.5, "1", "life", "a crippled limb's muscles at half their peak torques"),
  severBlow: sourced(0.5, "1", "life", "a cut worth half a limb's bar that empties it takes the limb off"),
  severLoss: sourced(0.15, "1", "life", "a cut costs 0.15 of full life"),
  through: sourced(0.25, "1", "life", "a point through a part takes a quarter of full life"),
  unit: sourced(100, "J/HP", "damage-unit", "one hit point is 100 J of blunt blow"),
  jolt: sourced(1.3, "1", "owner-jolt", "a clean punch on the head takes at least twice one on the trunk"),
  fist: derive("J", "the energy a hand stores loaded to a knuckle's injury, F^2 / 2k on the hand's stiffness, all of it the threshold",
    [si(KNUCKLE_INJURY), si(CONTACT_STIFFNESS.flesh.hand), sourced(1, "1", "fist-threshold", "the whole of it")],
    (force, stiffness, whole) => whole * force * force / (2 * stiffness)),
  worth: Object.freeze(Object.fromEntries(PRICED.map((mechanism) => [mechanism,
    derive("1", "the blunt price over this mechanism's", [MECHANISM_PRICE.blunt, MECHANISM_PRICE[mechanism]], (blunt, own) => blunt / own)],
  )) as Record<Priced, Quantity<number>>),
  layers: Object.freeze([Object.freeze({
    name: "skin",
    breach: Object.freeze({
      point: sourced(
        .25,
        "J",
        "gilchrist-2008",
        "the energy for a knife to penetrate the skin simulant, approximately 0.25 J (0.17 to 0.56 J)",
      ),
    }),
  })]),
  resistance: sourced(20, "N", "gilchrist-2008", "the force for a knife to penetrate the skin simulant, in the order of 20 N (18 to 36 N): "
    + "past the skin the tissue resists no more (negligible, Knight 1975, as Horsfall et al. 1999 read it)"),
  pointLoad: Object.freeze({
    threshold: sourced(1, "N", "point-load", "the shared minimum piercing load"),
    rate: sourced(.2, "HP/(N s)", "point-load", "shared calibration for the 30 s reptile injury target"),
  }),
  steadiness: Object.freeze({
    force: sourced(0.01, "1", "steadiness", "a per cent of the body's weight"),
    moment: sourced(0.0026, "m", "steadiness", "and 0.0026 weight-metres with each per cent"),
  }),
});

/**
 * **What a blow is worth**, hit points: its energy (`impactEnergy` in `src/combat/impact.ts`)
 * in the rulebook's unit, times what its mechanism's joule is worth. Every blow is priced, however
 * light.
 */
function blowDamage(rules: Rulebook, mechanism: Priced, energy: number): number {
  if (!(energy >= 0) || !Number.isFinite(energy)) throw new Error(`a blow's energy is a finite joules >= 0, not ${energy}`);
  return energy * rules.worth[mechanism].value / rules.unit.value;
}

/**
 * **What a blow takes from one of its sides**, hit points: the share of its `energy` that side
 * stores (`energyShares`, `src/combat/share.ts`), less what it spares (`fist`, for a bare hand
 * or foot meeting a body's own surface), priced at the `mechanism` it meets (`blowDamage`); none for no
 * share.
 */
export function sideDamage(rules: Rulebook, mechanism: Priced, energy: number, share: number, spared: number): number {
  return share > 0 ? blowDamage(rules, mechanism, Math.max(0, share * energy - spared)) : 0;
}

/** **What a blow's jolt takes from a brain's part**, hit points: `jolt` J (`joltEnergy`) times `Rulebook.jolt`, priced blunt. */
export function joltDamage(rules: Rulebook, jolt: number): number {
  return blowDamage(rules, "blunt", rules.jolt.value * jolt);
}

/**
 * **What a point does** (`pointWound`): pierced to a depth, m, or stopped by a layer, with the
 * damage it does, HP.
 */
type PointWound =
  | { readonly kind: "pierced"; readonly depth: number; readonly damage: number }
  | { readonly kind: "stopped"; readonly layer: string; readonly damage: number };

/**
 * **How deep a point goes and what it wounds** (`point-depth`): its side's share of the
 * blow, `energy` J, breaches the layers (`Rulebook.layers`) in turn; past them it goes in against
 * the tissue's resistance (`Rulebook.resistance`) as deep as the energy left drives it, no deeper
 * than the point's own `length`, m, and does the rules' share (`Rulebook.through`) of the body's
 * full life `life`, HP, in proportion to that depth over the part's `thickness`, m, all of it for
 * a point through. Stopped by a layer, it meets as blunt with the energy that reached it
 * (`blowDamage`).
 */
export function pointWound(rules: Rulebook, energy: number, length: number, thickness: number, life: number): PointWound {
  if (!(energy >= 0) || !Number.isFinite(energy)) throw new Error(`a point's energy is a finite joules >= 0, not ${energy}`);
  if (!(length > 0 && Number.isFinite(length) && thickness > 0 && Number.isFinite(thickness) && life >= 0 && Number.isFinite(life))) {
    throw new Error("a point wound needs a positive length and thickness and a finite life");
  }
  let left = energy;
  for (const layer of rules.layers) {
    const breach = layer.breach.point?.value ?? 0;
    if (left < breach) return { kind: "stopped", layer: layer.name, damage: blowDamage(rules, "blunt", left) };
    left -= breach;
  }
  const depth = Math.min(length, left / rules.resistance.value);
  return { kind: "pierced", depth, damage: rules.through.value * life * Math.min(1, depth / thickness) };
}

/** **What a cut does to a limb**: the share of its use it costs, and whether it goes through (`limbCut`). */
export interface LimbCut {
  readonly use: number;
  readonly through: boolean;
}

/**
 * **How far a cut of `energy` J goes through a limb** `thickness` m thick, taken as round (`Rulebook.cutting`): first its skin and its
 * flesh, the share of them cut being the use the limb loses, since what moves it runs there, and then its bone.
 */
export function limbCut(rules: Rulebook, energy: number, thickness: number): LimbCut {
  if (!(energy >= 0) || !Number.isFinite(energy)) throw new Error(`a cut's energy is a finite joules >= 0, not ${energy}`);
  if (!(thickness > 0 && Number.isFinite(thickness))) throw new Error("a limb that is cut has a positive thickness");
  const { skin, flesh, bone } = rules.cutting;
  const toBone = Math.PI * thickness * (skin.value + flesh.value * thickness / 4);
  return { use: Math.min(1, energy / toBone), through: energy >= toBone + bone.value };
}

/** Piercing injury, HP, from the interval's summed aligned normal impulse, N s. */
export function pointLoadDamage(rules: Rulebook, impulse: number, seconds: number): number {
  if (!(impulse >= 0) || !Number.isFinite(impulse) || !(seconds > 0) || !Number.isFinite(seconds)) {
    throw new Error("a point load needs finite nonnegative impulse and positive duration");
  }
  return rules.pointLoad.rate.value * Math.max(0, impulse - rules.pointLoad.threshold.value * seconds);
}

/** What a per cent of steadiness is under `rules`, as a ceiling. */
export function steadinessPercent(rules: Rulebook): AssistCeiling {
  return { force: rules.steadiness.force.value, moment: rules.steadiness.moment.value };
}

/** A steadiness is a finite per cent, none or more. */
function isSteadiness(steadiness: number): boolean {
  return Number.isFinite(steadiness) && steadiness >= 0;
}

/** The most an assist gives a body whose steadiness is `steadiness` per cent of its weight, each per cent being `percent`. */
export function steadinessCeiling(steadiness: number, percent: AssistCeiling): AssistCeiling {
  if (!isSteadiness(steadiness)) throw new Error(`a steadiness is a finite per cent >= 0, not ${steadiness}`);
  return { force: steadiness * percent.force, moment: steadiness * percent.moment };
}

/** The rules of `mode`, with `override` in place of any of them. */
export function rulebook(mode: Mode, override: RulebookOverride = {}): Rulebook {
  const load = override.pointLoad ?? RULES.pointLoad;
  if (load.threshold.unit !== "N" || load.rate.unit !== "HP/(N s)"
    || !Number.isFinite(load.threshold.value) || load.threshold.value < 0
    || !Number.isFinite(load.rate.value) || load.rate.value < 0) throw new Error("point-load rules need finite nonnegative N and HP/(N s)");
  const pointLoad = Object.freeze({ threshold: Object.freeze({ ...load.threshold }), rate: Object.freeze({ ...load.rate }) });
  const resistance = override.resistance ?? RULES.resistance;
  const layers = override.layers ?? RULES.layers;
  if (resistance.unit !== "N" || !(resistance.value > 0 && Number.isFinite(resistance.value))) {
    throw new Error("a point's resistance is a finite N over 0");
  }
  const breachable = (q: Quantity<number> | undefined): boolean =>
    q !== undefined && q.unit === "J" && q.value >= 0 && Number.isFinite(q.value);
  if (!layers.every((layer) => Object.values(layer.breach).every(breachable))) {
    throw new Error("a layer's breach is finite J, none or more");
  }
  switch (mode) {
    case "arena":
    case "dungeon":
      return deepFreeze(structuredClone({ ...RULES, ...override, pointLoad, mode }));
    default: {
      const never: never = mode;
      throw new Error(`no rulebook for ${String(never)}`);
    }
  }
}
