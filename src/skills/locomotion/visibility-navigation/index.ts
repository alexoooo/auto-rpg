import { varied, type Varied } from "../../framework/variations.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { deepFreeze } from "../../../core/state.ts";
import { routeWalker } from "../shared/navigation/navigation.ts";
import type { NavigatorPart } from "../../framework/navigation.ts";

/** **Visibility routes**: the config of the walker that routes to a place by the shortest visibility route round what it senses. */
interface VisibilityNavigationConfig extends Varied { readonly kind: "visibility-navigation" }

/** Visibility routes' variations: visibility routes, and those that go over a fallen body where no way leads round (`routeWalker`). */
const VARIATIONS = {
  "visibility-navigation": (spec: BodySpec, _config: VisibilityNavigationConfig) => routeWalker(spec),
  "over": (spec: BodySpec, _config: VisibilityNavigationConfig) => routeWalker(spec, "over"),
};

/** **Visibility routes** (`routeWalker`): a place reached by the shortest route round the solids sensed, corner to corner. */
export const VISIBILITY_NAVIGATION = deepFreeze<NavigatorPart<VisibilityNavigationConfig>>({
  role: "navigation",
  label: "Visibility routes",
  fields: [],
  slots: [],
  defaults: { kind: "visibility-navigation" },
  keys: { kind: true, variation: true },
  ...varied({
    skill: "visibility-navigation",
    label: "visibility routes",
    variations: VARIATIONS,
    of: (spec, config) => [spec, config],
    fits: [],
  }),
  faults: () => [],
  asSkill: { group: "Travel", ends: ["standing"] },
});

declare module "../../framework/navigation.ts" {
  interface NavigationConfigs {
    readonly "visibility-navigation": VisibilityNavigationConfig;
  }
}
