import type { Refused } from "../../core/refusal.ts";
import { resolveCharacter, modelHoldingChecked } from "../../core/bodies/models.ts";
import type { AttributeOverrides } from "../../core/bodies/character-attributes.ts";
import { withLoadout } from "../../core/bodies/items/carried.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { LabLoadout } from "./scenarios.ts";

/**
 * **The body a loadout makes**: the model's body, holding in each hand what the loadout says.
 * A loadout that holds nothing is the model's body itself. Boots and armour are the skin's
 * (`skin.ts`), and make no difference here.
 */
export function loadoutAttributes(loadout: LabLoadout & { readonly steadiness?: number | null }): AttributeOverrides {
  return {
    ...(loadout.steadiness != null ? { steadiness: loadout.steadiness } : {}),
    ...(loadout.haste != null ? { haste: loadout.haste } : {}),
    ...loadout.attributes,
  };
}

/** Construct the Lab's character through the shared resolver, then fit its equipment. */
export function loadoutSpec(loadout: LabLoadout): BodySpec {
  const own = resolveCharacter({
    model: loadout.model,
    attributes: loadoutAttributes(loadout),
    ...(loadout.skills ? { skills: loadout.skills } : {}),
  }).spec;
  return withLoadout(own, { left: loadout.left, right: loadout.right });
}

/** The steadiness the body of `spec` has, per cent of its weight: `steadiness`, the address's, or its character's own. */
export function loadoutSteadiness(steadiness: number | null, spec: BodySpec): number {
  return steadiness ?? spec.attributes.steadiness.value;
}

/** Admit external Lab attributes and equipment without allocating a world. */
export function loadoutSpecChecked(loadout: LabLoadout): BodySpec | Refused {
  return modelHoldingChecked(loadout.model, { left: loadout.left, right: loadout.right }, loadoutAttributes(loadout), loadout.skills);
}
