/**
 * **The striker's own state at a decision, as the fight record keeps it** (a root's `reading.striker`):
 * what a strike begins from and what is on its way to the body, in numbers a body of any build has.
 * The record keeps them raw, so which of them a predictor reads is chosen by fits of one set of
 * bouts. Places and velocities are from the body's centre of mass, m and m/s, along the ground's
 * way to the foe, to the right of it and up.
 *
 * - `effectors`: each effector's place and velocity, by its name in the spec's order: `[name, along,
 *   right, up, and the velocity's three]`.
 * - `bases`: each segment an effector's limb hangs from, `[name, facing, turning, and its place's
 *   three]`: the way it faces about up from the way to the foe, rad, and how fast it turns, rad/s.
 * - `last`: the last strike at a body that committed, `[s since it ended, its effector, its action,
 *   whether it ended a clean miss]` (`cleanMiss`); null before any.
 * - `live`: each action under way, `[effector, action, phase]`.
 * - `touches`: each of the foe's segments that will touch this body within a second as both now
 *   move (`contactReader`), `[segment, met, s, closing m/s, kg]`, both by their place in the specs.
 */
import { contactReader } from "../../src/skills/perception/contact.ts";
import { cleanMiss } from "../../src/skills/framework/action-instances.ts";
import { Quaternion, Vector3 } from "../../src/core/math/vector.ts";

/** How far ahead a touch is looked for, s: past any blow's flight. */
const AHEAD = 1;
const round = (x) => +x.toFixed(3);
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Each spec's contact reader and its segments' places, made once. */
const READERS = new WeakMap();
const readerOf = (spec) => {
  if (!READERS.has(spec)) READERS.set(spec, { touching: contactReader(spec), place: new Map(spec.segments.map((one, i) => [one.name, i])) });
  return READERS.get(spec);
};

/** The way a segment faces about up since its reference pose, rad (`headingOf`), from its view. */
const back = new Quaternion(), turn = new Quaternion(), across = new Vector3();
function facingOf({ rotation, rest }) {
  Quaternion.InverseToRef(rest, back);
  rotation.multiplyToRef(back, turn);
  across.set(1, 0, 0).applyRotationQuaternionToRef(turn, across);
  return Math.atan2(-across.z, across.x);
}

/** The state of the body of `spec` whose Mind sees `sight` (`Sight`) and strikes at `focus`. */
export function strikerState(spec, { view, report }, focus) {
  const { centre, velocity } = view.legs, dx = focus.centre.x - centre.x, dz = focus.centre.z - centre.z, far = Math.hypot(dx, dz) || 1;
  const x = dx / far, z = dz / far, line = Math.atan2(x, z);
  const from = (at, zero) => { const a = at.x - zero.x, b = at.z - zero.z; return [a * x + b * z, a * z - b * x, at.y - zero.y].map(round); };
  const effectors = spec.effectors ?? [], on = (name) => view.segments[name]?.attached;
  const { touching, place } = readerOf(spec), foes = readerOf(focus.spec).place;
  const last = (report.ledger ?? []).findLast((ended) => ended.committed && ended.target.kind === "body");
  return {
    effectors: effectors.filter(({ segment }) => on(segment)).map(({ segment, point }) => {
      const { position, velocity: moving } = view.pointMotion[segment][point];
      return [segment, ...from(position, centre), ...from(moving, velocity)];
    }),
    bases: [...new Set(effectors.map(({ base }) => base))].filter(on).map((name) => {
      const segment = view.segments[name];
      return [name, round(wrap(facingOf(segment) - line)), round(segment.spin.y), ...from(segment.centre, centre)];
    }),
    last: last ? [round(view.time - last.ended), last.effector, last.action, cleanMiss(last)] : null,
    live: (report.actions ?? []).map(({ effector, action, phase }) => [effector, action, phase]),
    touches: touching(view, focus, AHEAD).map(({ part, onto, seconds, closing, kg }) =>
      [foes.get(part), place.get(onto), round(seconds), round(closing), round(kg)]),
  };
}
