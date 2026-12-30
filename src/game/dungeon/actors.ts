import { lowsOf } from "../../control/ground.ts";
import characters from "../../../assets/characters/characters.json" with { type: "json" };
import { characterNamed, CHARACTERS, plainSpec, type BodyModel } from "../../core/bodies/models.ts";
import { deepFreeze } from "../../core/state.ts";
import { frameOf } from "../../core/bodies/spec/body.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { shapeBounds } from "../../core/bodies/spec/shape-bounds.ts";

/** A model's footprint in the Crypt. */
interface CryptModel {
  /** Its footprint's radius on the map, m: what its paths keep clear by and how far apart it is placed. */
  readonly radius: number;
}

/**
 * What a body's entry says of the Crypt (`BODY_MODELS`): whether a party can be of it, and its radius where that is not its
 * shape's (`reachOf`). The Warrior, the Rogue and the Skeleton give 0.35 m: by their shapes, arms out, it would be 0.67, 0.57 and
 * 0.49 m, and every path and placement of theirs would move.
 */
const ENTRIES: Readonly<Record<BodyModel, {
  readonly character: string;
  readonly crypt?: { readonly hero?: boolean; readonly radius?: number };
}>> = characters.bodies;

/** What a character's entry says of the Crypt: whether it is only ever a foe there. */
const FOES: Readonly<Record<string, { readonly model: string; readonly foe?: boolean }>> = characters.characters;

/** **The characters a party can be of**, in their file's order: whom the setup offers as the hero and the companions. */
export const HERO_CHARACTERS: readonly string[] =
  Object.freeze(CHARACTERS.filter((name) => ENTRIES[characterNamed(name).model].crypt?.hero && !FOES[name]!.foe));

/** How far `spec`'s colliders reach from its centre in the floor's plane, m: `docs/reference/reptile.md#encounters`. */
const reachOf = (spec: BodySpec): number => Math.max(...spec.segments.flatMap(s =>
  lowsOf(s.shape, frameOf(s)).map(p => Math.sqrt(p.at[0] * p.at[0] + p.at[2] * p.at[2]) + p.radius)));

/** Each model's `CryptModel`, read when first asked. */
const models = new Map<BodyModel, CryptModel>();

/** What the crypt needs of `model` (`CryptModel`). */
export function cryptModel(model: BodyModel, spec?: BodySpec): CryptModel {
  if (spec) {
    const base = plainSpec(model);
    const own = cryptModel(model);
    const footprint = (body: BodySpec) => Math.max(...body.segments.map(segment => {
      const b = shapeBounds(segment, segment.shape);
      const x = Math.max(Math.abs(b.min[0]), Math.abs(b.max[0]));
      const z = Math.max(Math.abs(b.min[2]), Math.abs(b.max[2]));
      return Math.sqrt(x * x + z * z);
    }));
    return { radius: own.radius * (footprint(spec) / footprint(base)) };
  }
  let read = models.get(model);
  if (!read) models.set(model, read = deepFreeze({ radius: ENTRIES[model].crypt?.radius ?? reachOf(plainSpec(model)) }));
  return read;
}
