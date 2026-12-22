import { blowLife, BLOW_SPEED } from "../../../combat/blow-life.ts";
import { handSet } from "../../../core/hand-set.ts";
import type { Rulebook } from "../../../combat/rulebook.ts";
import type { BodyView } from "../../../control/body.ts";
import { frameOf, segmentOf, type BodySpec } from "../../../core/bodies/spec/body.ts";
import { sub } from "../../../core/bodies/spec/vec.ts";
import { Quaternion, Vector3 } from "../../../core/math/vector.ts";
import { cbrt, square } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { deepFreeze } from "../../../core/state.ts";
import { anyBody } from "../../../parts/parts.ts";
import { aimOn } from "../../framework/aim-on.ts";
import type { AimAsking, AimPart } from "../../framework/aim-part.ts";
import { nearSurface } from "../../perception/openings.ts";

interface TellingConfig {
  readonly kind: "telling";
}

/** The least of the most at stake a part is struck for: a forearm nearer by is not struck for the trunk behind it. */
const LIKE = handSet({
  name: "LIKE", sort: "guess",
  says: "The share of the most life at stake on any part that a part must hold to be struck where it is the nearer to reach.",
  value: .5,
});

/** What a part's mass is taken to fill, kg/m3: a body's about water's. */
const DENSITY = 1000;

/** What a part of a struck body is to one limb: the share of the body's life a blow there takes, and about the area it shows, m2. */
interface Struck {
  readonly life: number;
  readonly area: number;
}

/**
 * Where `effector`'s limb hangs from the body: the segment it leaves (`EffectorSpec.base`), and the
 * joint it leaves it by from that segment's origin, in the reference pose; null for no effector.
 */
function rootOf(spec: BodySpec, effector: string): { readonly base: string; readonly joint: Vec3 } | null {
  const base = spec.effectors?.find((one) => one.segment === effector)?.base;
  const segment = base === undefined ? undefined : segmentOf(spec, base);
  if (base === undefined || !segment) return null;
  for (let at: string | undefined = effector; at !== undefined;) {
    const joint = spec.joints.find((one) => one.child === at);
    if (joint?.parent === base) return { base, joint: sub(joint.centre.value, frameOf(segment).origin) };
    at = joint?.parent;
  }
  return null;
}

/**
 * **Where a blow tells most**: of the parts of its target's region the strike can be driven at, by the
 * life at stake, a blow's there (`blowLife`) times how big it looks from the joint the striking limb
 * hangs by, its area over its area and the square of the way to it; aimed at where it comes nearest
 * that joint. Of those with `LIKE` of the most at stake it takes the one with the most that the strike
 * could begin at from where the bodies stand, else the one it is nearest beginning at; a strike under
 * way goes on where it drives (`Strikable`). So a trunk in reach is struck before a head beyond it, and
 * either before the arms in front of them, on any body and with any limb, no part named. Over 24,617
 * punches the part aimed at was met about as often as it looked big, times one number for every part.
 */
export const TELLING_AIM = deepFreeze<AimPart<TellingConfig>>({
  role: "aim", label: "Where a blow tells most", unit: null, slots: [], fields: [],
  defaults: { kind: "telling" }, keys: { kind: true }, fits: anyBody, faults: () => [],
  make(spec: BodySpec, _config: TellingConfig, _asking: Readonly<AimAsking>, rules: Rulebook) {
    const roots = new Map((spec.effectors ?? []).map(({ segment }) => [segment, rootOf(spec, segment)]));
    // What each part is to each limb: a cache, of specs alone, which never change.
    const known = new WeakMap<BodySpec, Map<string, Struck>>();
    const struckBy = (effector: string, foe: BodySpec, part: string): Struck => {
      let parts = known.get(foe);
      if (!parts) known.set(foe, parts = new Map());
      const key = `${effector} ${part}`;
      let struck = parts.get(key);
      if (!struck) {
        const area = square(cbrt(segmentOf(foe, part)!.mass.value / DENSITY));
        parts.set(key, struck = { life: blowLife(rules, spec, effector, foe, BLOW_SPEED, part), area });
      }
      return struck;
    };
    const turn = new Quaternion();
    const world = new Vector3();
    /** Where the joint `effector`'s limb hangs by is now, world; null where the body has no such limb. */
    const hangsAt = (view: BodyView, effector: string): Vec3 | null => {
      const root = roots.get(effector);
      const base = root && view.segments[root.base];
      if (!base) return null;
      Quaternion.InverseToRef(turn.set(base.rest.x, base.rest.y, base.rest.z, base.rest.w), turn);
      base.rotation.multiplyToRef(turn, turn);
      world.set(...root.joint).applyRotationQuaternionToRef(turn, world).addInPlace(base.position);
      return [world.x, world.y, world.z];
    };
    return aimOn((view, foe, names, effector, _ledger, strikable) => {
      const from = hangsAt(view, effector);
      if (!from) return null;
      const places = names.flatMap((part) => {
        const at = nearSurface(foe, part, from);
        const far = at && strikable(at);
        if (!at || far === null) return [];
        const { life, area } = struckBy(effector, foe.spec, part);
        const [x, y, z] = sub(at, from);
        return [{ at, far, worth: life * area / (area + square(x) + square(y) + square(z)) }];
      });
      const least = LIKE * places.reduce((most, { worth }) => Math.max(most, worth), 0);
      let best: typeof places[number] | null = null;
      for (const one of places) {
        if (one.worth < least) continue;
        if (best === null || one.far < best.far || one.far === best.far && one.worth > best.worth) best = one;
      }
      return best && { at: best.at };
    });
  },
});

declare module "../../config.ts" {
  interface AimConfigs { readonly telling: TellingConfig }
}
