import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { DrawnSegment } from "../render/drawn-body.ts";
import type { Puppet } from "../render/puppet.ts";

/**
 * How one who is held at his post moves as he is drawn, set by eye: turns in radians and their rates in turns a second. His chest rises
 * with his breath, he shifts his weight a little and looks about. `ease` is how long it takes to come and to go, s.
 */
const IDLE = Object.freeze({
  breath: Object.freeze({ turn: 0.05, rate: 0.27 }),
  sway: Object.freeze({ turn: 0.08, rate: 0.09 }),
  look: Object.freeze({ turn: 0.7, rate: 0.07, again: 0.043 }),
  nod: Object.freeze({ turn: 0.1, rate: 0.11 }),
  ease: 0.2,
});

const UP = new Vector3(0, 1, 0);
const work = { turn: new Quaternion(), more: new Quaternion(), arm: new Vector3(), aside: new Vector3(), ahead: new Vector3() };

/** Turns `segments` by `turn` about `pivot`. */
function turnAbout(segments: readonly DrawnSegment[], pivot: Vector3, turn: Quaternion): void {
  for (const { node } of segments) {
    node.position.subtractToRef(pivot, work.arm);
    work.arm.rotateByQuaternionToRef(turn, work.arm);
    pivot.addToRef(work.arm, node.position);
    turn.multiplyToRef(node.rotationQuaternion!, node.rotationQuaternion!);
  }
}

/** Lays them on a puppet just posed, at `time` of the frame drawn, s; `held` while its body is. */
export type Idle = (held: boolean, time: number) => void;

/**
 * **The small movements of a body that stands held**, which the simulation does not move at all: they are laid on `puppet` once it is
 * posed, and nothing but the picture has them. `own`, any number, sets his apart from another's. A body with no chest and head of its
 * own stays as it is.
 */
export function idleOf(puppet: Puppet, own: number): Idle {
  const { segments, spec } = puppet;
  const [waist, chest, head, left, right] =
    ["middleTrunk", "upperTrunk", "head", "thigh.left", "thigh.right"].map(name => segments.get(name));
  if (!waist || !chest || !head || !left || !right) return () => {};
  const upper = new Set(["upperTrunk"]);
  // What is added is looked at in its turn, so this finds all that the chest carries.
  for (const name of upper) for (const { parent, child } of spec.joints) if (parent === name) upper.add(child);
  const carried = [...upper].flatMap(name => segments.get(name) ?? []);
  const phase = 2 * Math.PI * (own * 0.618 % 1);
  const wave = (rate: number, time: number) => Math.sin(2 * Math.PI * rate * time + phase * (1 + rate));
  let weight = 0;
  let last = 0;
  return (held, time) => {
    const step = Math.max(0, time - last) / IDLE.ease;
    last = time;
    weight = Math.max(0, Math.min(1, weight + (held ? step : -step)));
    if (weight === 0) return;
    const { breath, sway, look, nod } = IDLE;
    right.node.position.subtractToRef(left.node.position, work.aside);
    work.aside.y = 0;
    work.aside.normalize();
    Vector3.CrossToRef(work.aside, UP, work.ahead);
    const about = (axis: Vector3, angle: number) => Quaternion.RotationAxisToRef(axis, weight * angle, work.more);
    about(work.aside, breath.turn * wave(breath.rate, time));
    work.turn.copyFrom(work.more);
    about(work.ahead, sway.turn * wave(sway.rate, time));
    work.more.multiplyToRef(work.turn, work.turn);
    turnAbout(carried, waist.node.position, work.turn);
    about(work.aside, nod.turn * wave(nod.rate, time));
    work.turn.copyFrom(work.more);
    about(UP, look.turn * (wave(look.rate, time) + wave(look.again, time)) / 2);
    work.more.multiplyToRef(work.turn, work.turn);
    turnAbout([head], chest.node.position, work.turn);
  };
}
