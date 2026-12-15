import { anyBody } from "../../parts/parts.ts";
import { deepFreeze } from "../../core/state.ts";
import { Vector3 } from "../../core/math/vector.ts";
import type { AimPart } from "../framework/aim-part.ts";
import { nearestSurface } from "./targets.ts";

interface NearestConfig {
  readonly kind: "nearest";
}

/** An approach toward the exposed surface nearest the limb's striking point. */
export const NEAREST_AIM = deepFreeze<AimPart<NearestConfig>>({
  role: "aim", label: "Nearest surface", unit: null, slots: [], fields: [],
  defaults: { kind: "nearest" }, keys: { kind: true }, fits: anyBody, faults: () => [],
  make() {
    const world = new Vector3();
    return (view, target, effector) => {
      if (target.kind === "point") return { at: target.at };
      const point = view.effectors[effector]?.points.strike;
      if (!point) return null;
      point.applyRotationQuaternionToRef(view.root.rotation, world).addInPlace(view.root.position);
      const surface = nearestSurface(view.senses, world.asArray(), () => true, target.body, target.region);
      return surface ? { at: surface.at } : null;
    };
  },
});

declare module "../config.ts" {
  interface AimConfigs { readonly nearest: NearestConfig }
}
