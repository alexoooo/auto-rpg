import type { GaitName } from "../../../skills/framework/skill.ts";
import { atan2, cos, hypot, sin } from "../../../core/math/real.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { envelopePace, steeredPace, turnAt } from "../../../control/balance/walk-envelope.ts";
import { legSeconds } from "../../../skills/locomotion/shared/travel.ts";
import type { RoundName } from "../../../skills/perception/downed/route.ts";
import type { GroundPoint } from "../../../skills/framework/movement.ts";
import { keepOut } from "../../../skills/locomotion/shared/navigation/clear-step.ts";
import { rangeNear } from "../../../skills/locomotion/shared/navigation/navigation.ts";
import type { Walk, Walker, WalkStart } from "../contract/context.ts";
import { WALK_STARTS } from "../predictions/walk-start.ts";
import type { WalkArrivalTime } from "../contract/predictors.ts";
import type { Situation } from "../contract/situation.ts";
import { orderedFacing } from "../../ordered.ts";

/**
 * The most the orders let the body go, m/s: their pace, and no faster than the body's plain walk
 * goes forward where they say to walk (`Orders.walk`, `Sight.walkEnvelope`).
 */
function ceiling(now: Situation): number {
  const orders = now.orders;
  const envelope = now.sight.walkEnvelope;
  return Math.min(orders?.pace ?? Infinity, orders?.walk && envelope ? envelope.ways.forward.value : Infinity);
}

/**
 * **A walker** (`Walker`) for a body of `spec`, a walk priced as starting at the speed `start` says
 * (`WALK_STARTS`), arriving as walks were measured to (`arrivals`) where given, its ways past a body lying going round `round`.
 */
export function walker(_spec: BodySpec, start: WalkStart, arrivals: WalkArrivalTime | null, round: RoundName): Walker {
  const pace = (now: Situation, gait?: GaitName | null, forward = 1, right = 0): number => {
    const envelope = (gait === undefined || gait === null ? null : now.sight.legs.limitsOf(gait)?.envelope) ?? now.sight.legs.envelope;
    return Math.min(envelope ? envelopePace(envelope, forward, right) : Infinity, ceiling(now));
  };
  const stride = (now: Situation): number => {
    const envelope = now.sight.legs.envelope;
    return envelope ? envelopePace(envelope, 1, 0) : now.orders?.pace ?? 0;
  };
  /** The way the frame of `face` (rad) reads a ground direction: forward and to the right; forward everywhere with none. */
  const frameOf = (face: number | null) => (x: number, z: number): readonly [number, number] =>
    face === null ? [1, 0] : [x * sin(face) + z * cos(face), x * cos(face) - z * sin(face)];
  const seconds = (now: Situation, gait: GaitName, way: readonly GroundPoint[], face: number | null, near: number): number[] => {
    const limits = now.sight.legs.limitsOf(gait);
    const where = now.where;
    const v = now.velocity;
    const envelope = limits?.envelope;
    const most = face === null && envelope ? Math.min(ceiling(now), steeredPace(envelope, envelopePace(envelope, 1, 0))) : ceiling(now);
    if (!limits) {
      let at: GroundPoint = where;
      return way.map((point) => {
        const length = hypot(point.x - at.x, point.z - at.z);
        at = point;
        return length > 0 ? length / most : 0;
      });
    }
    const from = { x: where.x, z: where.z };
    return legSeconds(limits, { from, way, frame: frameOf(face), on: WALK_STARTS[start].start(from, way, v), ceiling: most, near });
  };
  return {
    pace,
    seconds,
    turning: (now, gait, angle) => {
      const envelope = now.sight.legs.limitsOf(gait)?.envelope;
      return angle === 0 ? 0 : envelope ? Math.abs(angle) / turnAt(envelope, 0) : Infinity;
    },
    stride,
    arrival: (now, gait, spot) => arrivals?.(now, gait, spot) ?? null,
    round,
    measured: arrivals !== null,
    obeying(now: Situation, gait: GaitName | null): number {
      const move = now.orders?.move;
      const face = orderedFacing(now.orders?.face ?? null);
      const where = now.where;
      const route = now.sight.report.navigation;
      if (gait === null || !move) return stride(now);
      /** How fast `gait` goes `way`, m/s, where it is longer than `near`. */
      const along = (way: readonly GroundPoint[], near: number): number => {
        let length = 0;
        let at: GroundPoint = where;
        for (const point of way) {
          length += hypot(point.x - at.x, point.z - at.z);
          at = point;
        }
        if (length <= near) return stride(now);
        const time = seconds(now, gait, way, face, near).reduce((sum, one) => sum + one, 0);
        return time > 0 ? length / time : stride(now);
      };
      switch (move.kind) {
        case "direct": {
          const { x, z } = move.direction;
          const length = hypot(x, z);
          if (length === 0) return stride(now);
          const [forward, right] = frameOf(face)(x / length, z / length);
          return pace(now, gait, forward, right);
        }
        case "range": {
          const other = now.sight.view.senses.others.find((body) => body.id === move.focus && !body.out);
          if (!other) return stride(now);
          const dx = other.centre.x - where.x;
          const dz = other.centre.z - where.z;
          const apart = hypot(dx, dz);
          const gap = apart - (move.near + move.far) / 2;
          if (apart - move.far <= 0 && move.near - apart <= 0) return stride(now);
          const spot = { x: where.x + dx * gap / apart, z: where.z + dz * gap / apart };
          return along(route?.route.length ? route.route : [spot], rangeNear(move));
        }
        case "place": {
          const goal = move.points.at(-1)!;
          return along(
            route?.goal && route.goal.x === goal.x && route.goal.z === goal.z && route.route.length ? route.route : move.points,
            move.near,
          );
        }
        default: {
          const never: never = move;
          throw new Error(`unknown movement ${JSON.stringify(never)}`);
        }
      }
    },
    facing(now: Situation): number {
      const { focus, sight } = now;
      return focus
        ? atan2(focus.centre.x - sight.view.legs.centre.x, focus.centre.z - sight.view.legs.centre.z)
        : sight.report.legs.heading;
    },
    kept<A extends Walk>(now: Situation, asked: A, exempt: string | null = null): A {
      const kept = keepOut(now.sight.view, now.sight.navigation.clearance, asked, exempt, now.orders?.pace);
      const gait = now.orders?.gait;
      return gait === undefined ? kept : { ...kept, gait };
    },
  };
}
