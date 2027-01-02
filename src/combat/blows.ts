import { Quaternion, Vector3 } from "../core/math/vector.ts";
import { referencePointToRef, turnOfToRef } from "../core/bodies/read-motion.ts";
import { carriedFrame } from "../core/bodies/build/rigid.ts";
import { pointsInto } from "./points.ts";
import type { BuiltBody } from "../core/bodies/build/build-body.ts";
import type { ContactPair, ShapesMet } from "../core/physics/engine.ts";
import type { Vec3 } from "../core/quantity.ts";
import type { FaceSpec, PlaceSpec } from "../core/bodies/spec/body.ts";
import { deepFreeze } from "../core/state.ts";
import { watchTouches, type Part, type Touch, type TouchWatch } from "./touches.ts";
import type { World } from "../core/world/world.ts";
import type { Hold } from "../core/bodies/build/contact-mass.ts";
import type { MuscleDriver } from "../core/bodies/muscle/driver.ts";
import { thicknessOf, woundBody, type Pool, type Wound } from "./pool.ts";
import { joltDamage, limbCut, pointLoadDamage, pointWound, sideDamage, type Mechanism, type Rulebook } from "./rulebook.ts";
import { joltEnergy } from "./impact.ts";
import { energyShares } from "./share.ts";

/**
 * Contact injury is physical and has no striker. New closing touches share their impact energy
 * by compliance and are priced by the strongest pair's directed mechanism. Anatomical points
 * instead injure the opposing body under sustained normal load, once per rigid-body pair and
 * interval, with every qualifying shape included. Carried points wound only on impact, by their depth
 * into the body's own surface (`pointWound`); a point meeting an item meets it blunt. Sides and
 * reverse contacts remain blunt. A carried item intercepts sustained piercing injury. A bare hand or
 * foot meeting a body's own surface lets the first of its share go (`Rulebook.fist`). A touch on a
 * segment's own shape reads the place it lands in, where the segment states one there (`PlaceSpec`).
 */

const AXES = ["x", "y", "z"] as const;

/** A body in the fight: its side, its pool, and what it was built as. */
export interface Fighter {
  readonly id: string;
  /** Fighters of one side never wound each other. */
  readonly side: string;
  readonly built: BuiltBody;
  readonly pool: Pool;
  /**
   * Its muscles: each freedom holds through a blow with the ceilings they were last given
   * (`holdsOf`). A fighter without them meets every blow with its joints free.
   */
  readonly muscles?: Pick<MuscleDriver, "channels" | "bounds">;
}

/** The freedoms whose muscles `muscles` hold through a contact with, and what each gives toward either sense (`Hold`). */
export function holdsOf(muscles: Pick<MuscleDriver, "channels" | "bounds">): Hold[] {
  return muscles.channels.map((channel, i) => ({
    joint: channel.joint,
    index: channel.index,
    negative: muscles.bounds.negative[i]!,
    positive: muscles.bounds.positive[i]!,
  }));
}

/** The stiffness of two surfaces in series, N/m: `Infinity` where both are rigid (null). */
const seriesStiffness = (stiffness: readonly (number | null)[]): number =>
  1 / stiffness.reduce<number>((sum, k) => sum + (k === null ? 0 : 1 / k), 0);

/** One side of a blow: the surface that met the other's. */
interface BlowSide {
  readonly fighter: string;
  readonly segment: string;
  /** The carried item whose shape was touched, by name; null for the segment's own. */
  readonly item: string | null;
  /**
   * The contact region on the segment or carried item, where it states a separate collider; or the
   * place on the segment's own shape that was touched (`PlaceSpec`).
   */
  readonly region?: string;
  /** Absent for blunt contact; the opposing surface's aligned mechanism prices this wound. */
  readonly mechanism?: Mechanism;
  /** Effective impact mass, or the contacted rigid mass for a load record, kg. */
  readonly kg: number;
  /** The compliance share of the two surfaces, 0 to 1; load injury uses impulse directly. */
  readonly share: number;
  /**
   * Where a brain's part was struck on its own surface, the blow's jolt to it, J (`joltEnergy`),
   * which `damage` prices beside the share.
   */
  readonly jolt?: number;
  /** Hit points requested from this physical cause of injury, before the struck part's cost in life (`lifeTaken`). */
  readonly damage: number;
  /** What it did to this side's pool; null where no wound is requested. */
  readonly wound: Wound | null;
}

/** A blow: two surfaces of two sides' bodies that met, the side built first first. */
interface ContactInjury {
  /** The world's clock when it landed, s. */
  readonly time: number;
  /** Where, world, m, and the normal, out of the first side into the second. */
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly sides: readonly [BlowSide, BlowSide];
}

/** Impact energy and sustained load are separate physical causes of injury. */
export type LandedBlow = ContactInjury & (
  | { readonly kind: "impact"; readonly energy: number; readonly closing: number }
  | { readonly kind: "load"; readonly impulse: readonly [number, number]; readonly seconds: number }
);

/** Whether `blow` wounded nobody: neither side took a share. */
export const isClash = (blow: LandedBlow): boolean => blow.sides.every((side) => side.share === 0);

/** The life `side` of a blow lost to it, HP (`Wound.life`): none where it took no wound. */
export const lifeTaken = (side: Pick<BlowSide, "wound">): number => side.wound?.life ?? 0;

/** The sides `blow` wounded. */
export const woundedIn = (blow: LandedBlow): readonly (BlowSide & { readonly wound: Wound })[] =>
  blow.sides.filter((side): side is BlowSide & { readonly wound: Wound } => side.wound !== null);

/** The pair of `pairs` the solver pushed on hardest, the first of equals: the surfaces a blow is read from. */
function strongest(pairs: readonly ContactPair[]): ContactPair {
  let best = pairs[0]!;
  for (const pair of pairs) if (pair.impulse > best.impulse) best = pair;
  return best;
}

export interface BlowWatch {
  /**
   * Every blow and clash so far, in the order they landed: the state's list. A blow is frozen as
   * it lands, so one a listener was handed is a record no load writes into.
   */
  readonly blows: readonly LandedBlow[];
  /** Its memory (`src/core/state.ts`). */
  readonly state: object;
  /** Watch `fighter` too, after those watched already (`TouchWatch.add`): a touch of two is read from the one given first. */
  add(fighter: Fighter): void;
  dispose(): void;
}

/** **What a blow watch remembers.** */
interface BlowState {
  /** Its touch watch's memory: the touches under way, and each body as the last step left it. */
  readonly touches: object;
  readonly blows: LandedBlow[];
}

/**
 * **The surface a blow touches** (`watchBlows`' `surfaceOf`): the item that owns the shape, or
 * null on a body's own; its region or place, where it states one; its stiffness, N/m, null for an
 * item, which is rigid; and how it wounds where it is directed, in the body's reference frame.
 */
interface TouchedSurface {
  readonly item: string | null;
  readonly region?: string;
  readonly stiffness: number | null;
  readonly directed?: {
    readonly mechanism: "point" | "edge";
    readonly direction: Vec3;
    readonly alignment: number;
    readonly depth?: number;
  };
}

/**
 * Refuse a `fighter` whose blows cannot be read: a segment that states no surface, or one not in N/m, or a face directed by no
 * valid direction or depth.
 */
function checkFaces(fighter: Fighter): void {
  for (const segment of fighter.built.segments.values()) {
    const own = [
      segment.spec.surface,
      ...(segment.spec.contacts ?? []).map(c => c.surface),
      ...(segment.spec.places ?? []).map(place => place.surface),
    ];
    if (own.some(surface => surface?.stiffness?.unit !== "N/m")) {
      throw new Error(`${fighter.id}'s ${segment.spec.name} states no surface in N/m: a blow has nothing to share by`);
    }
    const carried: readonly FaceSpec[] = segment.rigid.owners.flatMap((owner) =>
      owner.kind === "carried-region" ? [owner.region.surface] : []);
    for (const face of [...own, ...carried]) {
      const depth = face.directed?.depth;
      if (depth && !(depth.unit === "m" && depth.value > 0 && Number.isFinite(depth.value))) {
        throw new Error("a point's depth is a finite length over 0, m");
      }
      const directed = face.directed;
      if (directed && ((directed.mechanism !== "point" && directed.mechanism !== "edge")
        || directed.direction.unit !== "1" || directed.alignment.unit !== "1" || directed.direction.value.length !== 3
        || !directed.direction.value.every(Number.isFinite) || !directed.direction.value.some(v => v !== 0)
        || !(directed.alignment.value >= 0 && directed.alignment.value <= 1))) {
        throw new Error("a directed surface states point or edge, a finite direction and a normal cosine in 0..1");
      }
    }
    for (const owner of segment.rigid.owners) {
      if (owner.kind === "carried-region" && owner.region.surface.directed?.mechanism === "point" && !owner.region.surface.directed.depth)
        throw new Error(`${owner.carried.item.name}'s point states no depth: it has nothing to wound by`);
    }
  }
}

/** What a blow reads of a fighter, found as it joins the watch. */
interface Watched {
  /** Its place among the fighters: a touch of two is read from the earlier. */
  readonly place: number;
  /** Its parts' thicknesses, m (`partThickness`). */
  readonly thickness: ReadonlyMap<string, number>;
  /** Its bare limbs, which a blow on a body's own surface spares up to `Rulebook.fist`: its hands and its feet (`foot-threshold`). */
  readonly limbs: ReadonlySet<string>;
  /** Its parts that hold a brain, which a blow on their own surface also jolts (`Rulebook.jolt`). */
  readonly brains: ReadonlySet<string>;
}

/**
 * Read the blows among `starting`, and whoever joins them (`BlowWatch.add`), in `world` under `rules`; `onBlow` hears each as it
 * lands. A fighter whose faces cannot be read is refused (`checkFaces`). What it holds states no stiffness: an item is rigid.
 */
export function watchBlows(world: World, starting: readonly Fighter[], rules: Rulebook, onBlow?: (blow: LandedBlow) => void): BlowWatch {
  const blows: LandedBlow[] = [];
  const watched = new Map<Fighter, Watched>();
  /** Whether `part` can meet in a blow: its fighter's fight has not ended and the part is on. */
  const inFight = ({ body, segment }: Part<Fighter>): boolean => body.pool.ending() === null && body.pool.attached(segment.spec.name);
  /** The touched shape's owner, stiffness (null for an item, which is rigid) and optional mechanism, in the body's reference frame. */
  const where = new Vector3();
  /** The place on `segment`'s own shape that `point` (world) is in, if it states one there. */
  const placeAt = (segment: Part<Fighter>["segment"], point: Vec3): PlaceSpec | undefined => {
    if (!segment.spec.places) return undefined;
    const at = referencePointToRef(segment, point, where);
    return segment.spec.places.find(place => place.within.some(box => AXES.every(axis =>
      (box[axis]?.min === undefined || at[axis] >= box[axis].min.value)
      && (box[axis]?.max === undefined || at[axis] <= box[axis].max.value))));
  };
  /** The surface touched: the shape's owner, and on a segment's own shape the place `point` (world) is in, where one is given. */
  const surfaceOf = ({ segment }: Part<Fighter>, shape: number, point?: Vec3): TouchedSurface => {
    const owner = segment.rigid.owners[shape]!;
    const read = (face: FaceSpec) => face.directed
      ? {
        directed: {
          mechanism: face.directed.mechanism,
          direction: face.directed.direction.value,
          alignment: face.directed.alignment.value,
          ...(face.directed.depth ? { depth: face.directed.depth.value } : {}),
        },
      }
      : {};
    switch (owner.kind) {
      case "segment": {
        const place = point && placeAt(segment, point);
        return place ? { item: null, region: place.name, stiffness: place.surface.stiffness.value, ...read(place.surface) }
          : { item: null, stiffness: segment.spec.surface.stiffness.value, ...read(segment.spec.surface) };
      }
      case "region": return {
        item: null,
        region: owner.region.name,
        stiffness: owner.region.surface.stiffness.value,
        ...read(owner.region.surface),
      };
      case "carried": return { item: owner.carried.item.name, stiffness: null };
      case "carried-region": {
        const result = { item: owner.carried.item.name, region: owner.region.name, stiffness: null };
        const face = read(owner.region.surface);
        if (!face.directed) return result;
        const frame = carriedFrame(owner.carried);
        const v = face.directed.direction;
        const along = (k: number): number => frame.x[k]! * v[0] + frame.y[k]! * v[1] + frame.z[k]! * v[2];
        const direction: Vec3 = [along(0), along(1), along(2)];
        return { ...result, directed: { ...face.directed, direction } };
      }
      default: {
        const never: never = owner;
        throw new Error(`unknown shape owner ${JSON.stringify(never)}`);
      }
    }
  };
  const normal = new Vector3();
  const inverse = new Quaternion();
  const mechanismOf = (part: Part<Fighter>, surface: TouchedSurface, direction: Vec3, sign: number): Mechanism => {
    if (!surface.directed) return "blunt";
    normal.set(...direction).scaleInPlace(sign)
      .applyRotationQuaternionToRef(Quaternion.InverseToRef(turnOfToRef(part.segment, inverse), inverse), normal);
    const into = pointsInto(surface.directed.direction, [normal.x, normal.y, normal.z], surface.directed.alignment);
    return into ? surface.directed.mechanism : "blunt";
  };
  const publish = (blow: LandedBlow) => {
    deepFreeze(blow);
    blows.push(blow);
    onBlow?.(blow);
  };
  /** `blow` dealt to `fighter`'s pool, and what it does to the body (`woundBody`). */
  const wound = (fighter: Fighter, blow: Parameters<Pool["wound"]>[0]): Wound => {
    const done = fighter.pool.wound(blow);
    woundBody(fighter.built, done, rules);
    return done;
  };
  const land = (
    first: Part<Fighter>,
    second: Part<Fighter>,
    pair: ShapesMet,
    location: Pick<ContactPair, "point" | "normal">,
    energy: number,
    kg: readonly [number, number],
    closing: number,
  ) => {
    const surfaces = [surfaceOf(first, pair.mine, location.point), surfaceOf(second, pair.theirs, location.point)] as const;
    const shares = energyShares(surfaces.map(surface => surface.stiffness));
    const mechanisms = [mechanismOf(first, surfaces[0], pair.normal, 1), mechanismOf(second, surfaces[1], pair.normal, -1)] as const;
    const side = (part: Part<Fighter>, k: 0 | 1): BlowSide => {
      const name = part.segment.spec.name;
      const { thickness, limbs, brains } = watched.get(part.body)!;
      const share = shares[k]!;
      const opposing = surfaces[k === 0 ? 1 : 0];
      const spared = surfaces[k].item === null && opposing.item === null && limbs.has(name) ? rules.fist.value : 0;
      // A point wounds a body's own surface by its depth (carried) or its press (anatomical, `readLoads`); it meets an item blunt.
      const met = mechanisms[k === 0 ? 1 : 0];
      const armedPoint = met === "point" && opposing.item !== null && surfaces[k].item === null;
      const pierce = armedPoint && share > 0
        ? pointWound(rules, share * energy, opposing.directed!.depth!, thickness.get(name)!, part.body.pool.total)
        : null;
      const mechanism: Mechanism = met === "point" ? (opposing.item === null || pierce?.kind === "pierced" ? "point" : "blunt") : met;
      const jolt = surfaces[k].item === null && brains.has(name)
        ? joltEnergy(kg[k === 0 ? 1 : 0], kg[k], closing, part.segment.rigid.mass)
        : 0;
      const damage = (mechanism === "point" ? pierce?.damage ?? 0 : pierce?.damage ?? sideDamage(rules, mechanism, energy, share, spared))
        + joltDamage(rules, jolt);
      const depth = rules.cuts === "depth" && (mechanism === "edge" || mechanism === "axe")
        ? limbCut(rules, share * energy, thickness.get(name)!)
        : null;
      return { fighter: part.body.id, segment: name, item: surfaces[k].item, ...(surfaces[k].region ? { region: surfaces[k].region } : {}),
        ...(mechanism === "blunt" ? {} : { mechanism }), kg: kg[k], share, ...(jolt > 0 ? { jolt } : {}), damage,
        wound: share > 0 ? wound(part.body, { part: name, damage, mechanism, depth }) : null };
    };
    publish({ kind: "impact", time: world.time, point: location.point, normal: location.normal, closing, energy,
      sides: [side(first, 0), side(second, 1)] });
  };
  const pointed = (part: Part<Fighter>) => part.segment.rigid.owners.some((_, shape) => {
    const surface = surfaceOf(part, shape);
    return surface.item === null && surface.directed?.mechanism === "point";
  });
  /** Every watched part in its fighter's place, where each is, and those a point of whose own can press. */
  const ordered: Part<Fighter>[] = [];
  const indices = new Map<Part<Fighter>["segment"]["body"], number>();
  const points = new Set<Part<Fighter>["segment"]["body"]>();
  const join = (fighter: Fighter) => {
    checkFaces(fighter);
    const { spec } = fighter.built;
    watched.set(fighter, { place: watched.size, thickness: thicknessOf(spec), limbs: new Set(spec.wounds.bareExtremities ?? []),
      brains: new Set(spec.wounds.brain ?? []) });
    for (const segment of fighter.built.segments.values()) {
      const part = { body: fighter, segment };
      indices.set(segment.body, ordered.length);
      ordered.push(part);
      if (pointed(part)) points.add(segment.body);
    }
  };
  starting.forEach(join);
  const readLoads = () => {
    if (points.size === 0) return;
    for (let i = 0; i < ordered.length; i++) {
      const first = ordered[i]!;
      if (!inFight(first)) continue;
      const contacts = world.physics.contactsOf(first.segment.body, other => other !== null && (indices.get(other) ?? -1) > i
        && (points.has(first.segment.body) || points.has(other)));
      for (const contact of contacts) {
        const second = ordered[indices.get(contact.other!)!]!;
        if (first.body.side === second.body.side || !inFight(first) || !inFight(second)) continue;
        const impulses: [number, number] = [0, 0];
        let selected: ContactPair | null = null;
        for (const pair of contact.pairs) {
          const surfaces = [surfaceOf(first, pair.mine, pair.point), surfaceOf(second, pair.theirs, pair.point)];
          const pierces = [surfaces[0]!.item === null && mechanismOf(first, surfaces[0]!, pair.normal, 1) === "point",
            surfaces[1]!.item === null && mechanismOf(second, surfaces[1]!, pair.normal, -1) === "point"];
          for (const k of [0, 1] as const) if (pierces[1 - k] && surfaces[k]!.item === null && surfaces[k]!.stiffness !== null) {
            impulses[k] += pair.impulse;
            if (!selected || pair.impulse > selected.impulse) selected = pair;
          }
        }
        if (!selected) continue;
        const damage = impulses.map(impulse => pointLoadDamage(rules, impulse, world.dt));
        if (!damage.some(value => value > 0)) continue;
        const pair = selected;
        const surfaces = [surfaceOf(first, pair.mine, pair.point), surfaceOf(second, pair.theirs, pair.point)];
        const shares = energyShares(surfaces.map(surface => surface.stiffness));
        const side = (part: Part<Fighter>, k: 0 | 1): BlowSide => ({ fighter: part.body.id, segment: part.segment.spec.name,
          item: surfaces[k]!.item, ...(surfaces[k]!.region ? { region: surfaces[k]!.region } : {}),
          ...(impulses[k] > 0 ? { mechanism: "point" as const } : {}), kg: part.segment.rigid.mass, share: shares[k]!, damage: damage[k]!,
          wound: damage[k]! > 0 ? wound(part.body, { part: part.segment.spec.name, damage: damage[k]!, mechanism: "point" }) : null });
        publish({ kind: "load", time: world.time, point: pair.point, normal: pair.normal, impulse: impulses, seconds: world.dt,
          sides: [side(first, 0), side(second, 1)] });
      }
    }
  };
  const carries = ({ segment }: Part<Fighter>): boolean =>
    segment.rigid.owners.some(({ kind }) => kind === "carried" || kind === "carried-region");
  /** The shapes `touch` is read from (`Rulebook.reads`). */
  const readFrom = (touch: Touch<Fighter>): ShapesMet => {
    const met = rules.reads === "traced" && (carries(touch.of) || carries(touch.on!)) ? touches.firstMet(touch) : null;
    return met ?? strongest(touch.pairs);
  };
  const placeOf = (fighter: Fighter): number => watched.get(fighter)!.place;
  const touches: TouchWatch<Fighter> = watchTouches(world, starting, {
    // A touch is read from the earlier of its two: only a fighter with one of another side after it has one to read.
    reads: (fighter: Fighter) => [...watched.keys()].some((other) => placeOf(other) > placeOf(fighter) && other.side !== fighter.side),
    lasts: "pushed",
    holds: (fighter: Fighter) => (fighter.muscles ? holdsOf(fighter.muscles) : []),
    // Each pair of bodies is read once, from the one given first; a blow earlier in the step may have ended either's fight.
    counts: (first: Part<Fighter>, second: Part<Fighter> | null) => second !== null && second.body.side !== first.body.side
      && placeOf(second.body) > placeOf(first.body) && inFight(first) && inFight(second),
  }, (touch: Touch<Fighter>) => {
    const first = touch.of;
    const second = touch.on!;
    const pair = readFrom(touch);
    const stiffness = seriesStiffness([
      surfaceOf(first, pair.mine, touch.point).stiffness,
      surfaceOf(second, pair.theirs, touch.point).stiffness,
    ]);
    const { ofKg, onKg, energy } = touches.priced(touch, stiffness);
    const kg = [ofKg, onKg] as const;
    land(first, second, pair, touch, energy, kg, touch.closing);
  });

  let physical = world.afterStep(readLoads);
  const state: BlowState = { touches: touches.state, blows };
  return { state, get blows() { return state.blows; }, add(fighter) {
    join(fighter);
    touches.add(fighter);
    // The loads are read after the touches, as from the start.
    physical.dispose();
    physical = world.afterStep(readLoads);
  }, dispose() {
    physical.dispose();
    touches.dispose();
  } };
}
