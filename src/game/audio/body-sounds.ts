import { Quaternion, Vector3 } from "../../core/math/vector.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { lowsOf } from "../../control/ground.ts";
import { centreOfToRef, turnOfToRef } from "../../core/bodies/read-motion.ts";
import { watchTouches, type Touch, type TouchWatch } from "../../combat/touches.ts";
import type { World } from "../../core/world/world.ts";
import { wornBy } from "../appearance/models.ts";
import { isBodyModel } from "../../core/bodies/models.ts";
import { standsOn, type Substance } from "../../core/bodies/spec/body.ts";
import { impactCue, soundsOf, substanceOf, type SoundCue, type SoundKind } from "./cues.ts";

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
 * - **Air** (`airOf`): how fast the body's fastest extremity moves and what it is made of, which
 *   its one air voice follows (`GameAudio.swish`).
 *
 * This module has no page-only imports, so the Node stand can run it. A listener only reads: a bout with none is the same bout.
 */

/** A body that is heard: its key in a cue, and what it was built as. */
interface Heard {
  readonly id: string;
  readonly built: BuiltBody;
}

/** What a touch of something fixed is keyed by, beside the body's id. */
const GROUND = "ground";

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
 * touch with itself never. Everything fixed is stone. A touch too quiet for a cue is not heard.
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
    const key = `${of.body.id}:${on ? on.body.id : GROUND}`;
    const { energy, ofKg, onKg } = watch.priced(touch);
    const met = { energy, kg: 1 / (1 / ofKg + 1 / onKg) };
    const cue = impactCue(key, soundsOfTouch(touch), met, { x: touch.point[0], z: touch.point[2] });
    if (cue) heard(cue, touch);
  });
  return { dispose: () => watch.dispose() };
}

/** A body's air: its fastest point's speed, m/s, and what that point is made of. */
export interface Air {
  readonly speed: number;
  readonly thing: Substance;
}

/**
 * **`built`'s air** now, with where its fastest point is written into `at`. The points are those of
 * its extremities: the segments that are no joint's parent, with what they hold, each shape's ends
 * or corners (`lowsOf`). A point moves at its segment's velocity, which is its centre of mass's,
 * and its spin across the lever from that centre. No end is chosen ahead: the fastest is found each
 * time it is asked.
 */
export function airOf(built: BuiltBody): (at: Vector3) => Air {
  const parents = new Set([...built.joints.values()].map((joint) => joint.parent));
  const leaves = [...built.segments.values()].filter((segment) => !parents.has(segment)).map((segment) => {
    const centre = segment.rigid.centre;
    // Each point's lever from the centre of mass, in the reference pose's axes.
    const levers = segment.rigid.shapes.flatMap((shape) => lowsOf(shape, segment.frame))
      .map(({ at }) => new Vector3(at[0] - centre[0], at[1] - centre[1], at[2] - centre[2]));
    return { segment, levers, thing: substanceOf(built, segment) };
  });
  const turn = new Quaternion();
  const velocity = new Vector3();
  const spin = new Vector3();
  const centre = new Vector3();
  const lever = new Vector3();
  const across = new Vector3();
  return (at) => {
    let fastest = 0;
    let moving = built.spec.substance;
    at.setAll(0);
    for (const { segment, levers, thing } of leaves) {
      segment.body.linearVelocityToRef(velocity);
      segment.body.angularVelocityToRef(spin);
      turnOfToRef(segment, turn);
      centreOfToRef(segment, centre);
      for (const from of levers) {
        from.applyRotationQuaternionToRef(turn, lever);
        const speed = Vector3.CrossToRef(spin, lever, across).addInPlace(velocity).length();
        if (speed > fastest) {
          fastest = speed;
          moving = thing;
          centre.addToRef(lever, at);
        }
      }
    }
    return { speed: fastest, thing: moving };
  };
}
