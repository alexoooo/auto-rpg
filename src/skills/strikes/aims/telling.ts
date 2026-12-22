import { blowLife, BLOW_SPEED } from "../../../combat/blow-life.ts";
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

/** How long it keeps to the part it chose, s: two parts of like worth would else trade places through one blow. */
const KEPT = .25;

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
 * **Where a blow tells most**: of the parts of its target's region the strike can be driven at, the
 * one with the most life at stake, a blow's there (`blowLife`) times how big it looks from the joint
 * the striking limb hangs by, its area over its area and the square of the way to it; aimed at where
 * it comes nearest that joint, and kept to for `KEPT` s. So a trunk near by is struck before a head
 * leaning away, and either before the arms in front of them, on any body and with any limb, no part
 * named. Over 24,617 punches the part aimed at was met about as often as it looked big, times one
 * number for every part.
 */
export const TELLING_AIM = deepFreeze<AimPart<TellingConfig>>({
  role: "aim", label: "Where a blow tells most", unit: null, slots: [], fields: [],
  defaults: { kind: "telling" }, keys: { kind: true }, fits: anyBody, faults: () => [],
  make(spec: BodySpec, _config: TellingConfig, asking: Readonly<AimAsking>, rules: Rulebook) {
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
    // The part it keeps to, by limb, foe and region.
    const state = { kept: {} as Record<string, { part: string; until: number }> };
    const aim = aimOn((view, foe, names, effector, _ledger, strikable) => {
      const from = hangsAt(view, effector);
      if (!from) return null;
      if (view.resumed && asking.keeps) state.kept = {};
      const key = [effector, foe.id, ...names].join(" ");
      const kept = view.resumed ? undefined : state.kept[key];
      const held = kept && view.time < kept.until ? nearSurface(foe, kept.part, from) : null;
      if (held && strikable(held)) return { at: held };
      let best: { readonly part: string; readonly at: Vec3; readonly worth: number } | null = null;
      for (const part of names) {
        const at = nearSurface(foe, part, from);
        if (!at || !strikable(at)) continue;
        const { life, area } = struckBy(effector, foe.spec, part);
        const [x, y, z] = sub(at, from);
        const worth = life * area / (area + square(x) + square(y) + square(z));
        if (best === null || worth > best.worth) best = { part, at, worth };
      }
      if (best && asking.keeps) state.kept[key] = { part: best.part, until: view.time + KEPT };
      return best && { at: best.at };
    });
    return Object.assign(aim, { state });
  },
});

declare module "../../config.ts" {
  interface AimConfigs { readonly telling: TellingConfig }
}
