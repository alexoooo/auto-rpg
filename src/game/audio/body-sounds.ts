import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { lowsOf } from "../../control/ground.ts";
import { centreOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { watchTouches, type Touch, type TouchWatch } from "../../combat/touches.ts";
import type { World } from "../../core/world/world.ts";
import { wornBy } from "../appearance/models.ts";
import { isBodyModel } from "../../core/bodies/models.ts";
import { standsOn, type Substance } from "../../core/bodies/spec/body.ts";
import { impactCue, soundsOf, substanceOf, swishStrength, type SoundCue, type SoundKind, type SoundPoint } from "./cues.ts";

/**
 * **What a body sounds of**, read from the world and nothing else: its touches, and its air. No
 * scenario, balance or strike says when a sound is due.
 *
 * - **A touch** (`hearTouches`): a segment meeting another body, or something fixed, that it was
 *   not in contact with, while closing on it (`src/combat/touches.ts`, lasting as long as the
 *   contact). It is as loud as the energy it carries, as low as the mass that met is heavy, and of
 *   what the two that met are made of (`impactCue`, `soundsOf`, `src/game/audio/cues.ts`). A
 *   footfall is a foot meeting the ground, and sounds of what is on the foot (`footOf`); a fall is
 *   the trunk, the head and the limbs meeting it; a blow is one body's segment, or what it holds,
 *   meeting another's. Armour rattles as the body in it touches anything.
 * - **Air** (`airOf`): how fast each of the body's extremities swings, what it is made of and how
 *   heavy it is, which a swing's sound follows (`GameAudio.swish`).
 *
 * This module has no page-only imports, so the Node stand can run it. A listener only reads: a bout with none is the same bout.
 */

/** A body that is heard: its key in a cue, and what it was built as. */
interface Heard {
  readonly id: string;
  readonly built: BuiltBody;
}

/** What a body with no clothing of its own is heard to wear. */
const NOTHING = Object.freeze({ boots: false, armour: false });

/** What `built` wears, as its body is shown by default (`wornBy`): boots and armour are heard, and weigh nothing. */
const wearing = ({ spec }: BuiltBody) => isBodyModel(spec.model) ? wornBy(spec.model) : NOTHING;

/** What `built`'s foot sounds of on the ground. */
function footOf(built: BuiltBody): SoundKind {
  if (wearing(built).boots) return "boot";
  return built.spec.substance === "bone" ? "boneFoot" : "paw";
}

/** The segments `built` stands on, by name: its feet or its paws (`standsOn`). */
const feetOf = ({ spec }: BuiltBody): ReadonlySet<string> => new Set((spec.ends ?? []).filter(standsOn).map((end) => end.segment));

/**
 * Hear `bodies` in `world`: every segment's new touch with another of them or with something
 * fixed, as its cue. A pair of bodies is heard once, from the earlier of the two, and a body's
 * touch with itself never. Everything fixed is stone, and each segment that meets it is a pair of
 * its own: a body that falls lands part by part. A touch too quiet for a cue is not heard.
 * `beside` are bodies another listener hears: a touch of one of `bodies` on one of them is heard
 * here, and their own touches with anything else are not.
 */
export function hearTouches<B extends Heard>(
  world: World,
  bodies: readonly B[],
  heard: (cue: SoundCue, touch: Touch<B>) => void,
  beside: readonly B[] = [],
): { dispose(): void } {
  const place = new Map([...bodies, ...beside].map((body, i) => [body, i]));
  const feet = new Map([...place.keys()].map((body) => [body, feetOf(body.built)]));
  const soundsOfTouch = ({ of, on }: Touch<B>): readonly SoundKind[] => {
    const { built } = of.body;
    const sounds = !on && feet.get(of.body)!.has(of.segment.spec.name)
      ? [footOf(built)]
      : soundsOf(substanceOf(built, of.segment), on ? substanceOf(on.body.built, on.segment) : "stone");
    const armoured = wearing(built).armour || (on !== null && wearing(on.body.built).armour);
    return armoured ? [...sounds, "armour"] : sounds;
  };
  const watch: TouchWatch<B> = watchTouches(world, [...place.keys()], {
    reads: (body) => place.get(body)! < bodies.length,
    lasts: "contact",
    counts: (of, on) => on === null || place.get(on.body)! > place.get(of.body)!,
  }, (touch) => {
    const { of, on } = touch;
    const key = `${of.body.id}:${on ? on.body.id : of.segment.spec.name}`;
    const { energy, ofKg, onKg } = watch.priced(touch);
    const met = { energy, kg: 1 / (1 / ofKg + 1 / onKg) };
    const cue = impactCue(key, soundsOfTouch(touch), met, { x: touch.point[0], z: touch.point[2] });
    if (cue) heard(cue, touch);
  });
  return { dispose: () => watch.dispose() };
}

/** An extremity cutting the air: the swing it is of (`key`), its fastest point's speed, m/s, and where that is. */
export interface Air {
  readonly key: string;
  readonly speed: number;
  /** What it is made of, and its mass, kg. */
  readonly thing: Substance;
  readonly kg: number;
  readonly at: SoundPoint;
}

/**
 * **`built`'s air** now, keyed by `id`: each of its extremities that is heard to swing (`swishStrength`). They are the segments
 * that are no joint's parent, with what they hold, and their points each shape's ends or corners (`lowsOf`). A point moves at its
 * segment's velocity, which is its centre of mass's, and its spin across the lever from that centre; and it swings as fast as it
 * moves past the body's own centre of mass, so a body that walks, or falls, swings nothing by that.
 */
export function airOf({ id, built }: Heard): () => Air[] {
  const segments = [...built.segments.values()];
  const mass = segments.reduce((sum, { rigid }) => sum + rigid.mass, 0);
  const parents = new Set([...built.joints.values()].map((joint) => joint.parent));
  const leaves = segments.filter((segment) => !parents.has(segment)).map((segment) => {
    const centre = segment.rigid.centre;
    // Each point's lever from the centre of mass, in the reference pose's axes.
    const levers = segment.rigid.shapes.flatMap((shape) => lowsOf(shape, segment.frame))
      .map(({ at }) => new Vector3(at[0] - centre[0], at[1] - centre[1], at[2] - centre[2]));
    return { segment, levers, key: `${id}:${segment.spec.name}`, thing: substanceOf(built, segment), kg: segment.rigid.mass };
  });
  const turn = new Quaternion();
  const velocity = new Vector3();
  const body = new Vector3();
  const spin = new Vector3();
  const centre = new Vector3();
  const lever = new Vector3();
  const across = new Vector3();
  return () => {
    body.setAll(0);
    for (const segment of segments) {
      segment.body.linearVelocityToRef(velocity);
      body.addInPlace(velocity.scaleInPlace(segment.rigid.mass / mass));
    }
    return leaves.flatMap(({ segment, levers, key, thing, kg }): Air[] => {
      segment.body.linearVelocityToRef(velocity);
      velocity.subtractInPlace(body);
      segment.body.angularVelocityToRef(spin);
      turnOfToRef(segment, turn);
      centreOfToRef(segment, centre);
      let speed = 0;
      let at: SoundPoint = centre;
      for (const from of levers) {
        from.applyRotationQuaternionToRef(turn, lever);
        const moves = Vector3.CrossToRef(spin, lever, across).addInPlace(velocity).length();
        if (moves > speed) {
          speed = moves;
          at = { x: centre.x + lever.x, z: centre.z + lever.z };
        }
      }
      return swishStrength(speed) > 0 ? [{ key, speed, thing, kg, at }] : [];
    });
  };
}
