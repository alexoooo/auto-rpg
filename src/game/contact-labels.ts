import type { BuiltBody } from "../core/bodies/build/build-body.ts";
import type { ContactIdentity, ContactTarget } from "../core/bodies/contact-identity.ts";

/**
 * **What a fight's bodies are called by a mind that touches them**: a body's segment by its fighter's id and its own name, or
 * the world.
 */
export interface ContactLabels {
  /** Name `built`'s segments as those of the fighter `id`. */
  add(id: string, built: BuiltBody): void;
  /** What a contact with a physics body is told as: null for a body no one added. */
  readonly touched: ContactIdentity;
}

/** A fight's labels, none added yet: each found by its segment's physics body, however many bodies fight. */
export function contactLabels(): ContactLabels {
  const labels = new Map<number, ContactTarget>();
  return {
    add(id, built) {
      for (const [segment, part] of built.segments) {
        const guard = built.spec.marks.guards.includes(segment);
        labels.set(part.body.id, Object.freeze({ kind: "body", body: id, segment, guard }));
      }
    },
    touched: (other) => other ? labels.get(other.id) ?? null : { kind: "world" },
  };
}
