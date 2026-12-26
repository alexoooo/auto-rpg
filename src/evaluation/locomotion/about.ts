import type { BuiltLone } from "../lone.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import { atan2, cos, hypot, sin } from "../../core/math/real.ts";
import { wrap } from "../../core/math/turn.ts";
import type { Vector3 } from "../../core/math/vector.ts";
import { facingOf, footStatesOf, landingHeading, type FootState } from "../../control/support.ts";
import { standingOf } from "../standing-goal.ts";

/** How near the way asked the pelvis faces once it faces it, rad: more than a walk's own turning of it from step to step. */
const FACED = 15 * Math.PI / 180;

/** Over how long the body's velocity is read, and how long it stays facing the way once it has turned to it, s: about a walk's step. */
const STRIDE = .5;

/** How near the velocity asked the body goes once it goes that way at the pace, a share of the pace. */
const GOING = .2;

/**
 * **What held one landing back from the way asked**, degrees, above 0 on the side the foot had yet to turn. The five add up to how
 * far the foot faced from the way asked as it next left the ground: how far the heading the legs were given still lay from it
 * (`given`); how far a catch's held facing lay from that (`caught`); how far the bearing hip's stop kept the landing from facing so
 * (`hip`, `landingHeading`); how far the foot came down from the landing's heading (`missed`); and how far it turned back under him
 * while it bore (`slipped`, null where the trial or a fall ended first). `at` is s from the order, `short` how far from the place it
 * wanted the leg's reach made it land, m (null, a step that wants none). `carried` is how fast the body then went ahead of the way
 * the step was to face, and to the right of it, m/s.
 */
export type AboutLanding = {
  readonly at: number;
  readonly foot: string;
  readonly given: number;
  readonly caught: number;
  readonly hip: number;
  readonly missed: number;
  slipped: number | null;
  readonly short: number | null;
  readonly carried: readonly [ahead: number, right: number];
};

/**
 * **What a trial of going about came to**: s from the order until the pelvis first faced the way asked (`faced`), until it faced
 * it and then stayed so, up, for `STRIDE` (`turned`: the start of that stay), until the body went that way at the pace asked (`going`)
 * and until it was down (`down`), each null where it never was; and its landings.
 */
export type AboutReading = {
  readonly faced: number | null;
  readonly turned: number | null;
  readonly going: number | null;
  readonly down: number | null;
  readonly landings: readonly AboutLanding[];
};

const degrees = (angle: number): number => Math.round(wrap(angle) * 1800 / Math.PI) / 10;
const hundredth = (value: number): number => Math.round(value * 100) / 100;

/** The reader of `built`'s body told at `from` s to go `way`, unit, at `pace` m/s, for `seconds`: `step` after each step of the world. */
export function aboutReader(
  { world, body }: BuiltLone, { from, seconds, way, pace }: {
    readonly from: number; readonly seconds: number; readonly way: GroundPoint; readonly pace: number;
  },
) {
  const { hz } = world;
  const asked = atan2(way.x, way.z);
  const { commanded } = body.body;
  if (!commanded) throw new Error("a body told to go about is commanded");
  const { view } = commanded;
  const feet = footStatesOf(body.built);
  const trail: (readonly [number, number])[] = [];
  const landings: AboutLanding[] = [];
  /** Each foot's last landing and the way it faced there, until it leaves the ground. */
  const borne = new Map<string, { readonly landing: AboutLanding; readonly facing: number; readonly turning: number }>();
  let swinging: { readonly foot: FootState; readonly given: number; readonly held: number; readonly planned: number;
    readonly short: number | null } | null = null;
  let held: number | null = null;
  let faced: number | null = null;
  let turned: number | null = null;
  /** Since when it has faced the way without a break; null while it does not. */
  let since: number | null = null;
  let going: number | null = null;
  let down: number | null = null;

  /** Where the step under way is to land its foot facing, and what set it; null with no foot in the air. */
  const swingNow = (): typeof swinging => {
    const { balance } = view;
    const goal = standingOf(body.body.state);
    if (!balance || !goal) return null;
    // A catch holds the facing it began with (`StepState.facing`).
    held = balance.whose === "recovery" || balance.whose === "catch" ? held ?? balance.facing : null;
    const { own, phase } = balance;
    if (phase !== "swing" || !own) return null;
    // A step that turns the body (`SwingGoal.facing`) lands as it says, a catch among them: what is left of the way is its hip's.
    const turns = own.facing;
    const heading = turns === undefined ? held ?? goal.heading : goal.heading;
    const wanted = "wanted" in own ? own.wanted : undefined;
    return {
      foot: feet.find((one) => one.name === own.foot)!,
      given: goal.heading,
      held: heading,
      planned: turns ?? landingHeading(feet.find((one) => one.name !== own.foot)!, heading),
      short: wanted ? hundredth(hypot(own.to[0] - wanted[0], own.to[1] - wanted[1])) : null,
    };
  };
  /** The foot of the last swing has come down. */
  const land = (landed: NonNullable<typeof swinging>, at: number): void => {
    const facing = facingOf(landed.foot);
    const given = degrees(asked - landed.given);
    const caught = degrees(landed.given - landed.held);
    const hip = degrees(landed.held - landed.planned);
    const missed = degrees(landed.planned - facing);
    const turning = given + caught + hip + missed < 0 ? -1 : 1;
    const { x: vx, z: vz } = view.balance.velocity;
    const [fx, fz] = [sin(landed.planned), cos(landed.planned)];
    const landing: AboutLanding = {
      at: hundredth(at),
      foot: landed.foot.side,
      given: turning * given,
      caught: turning * caught,
      hip: turning * hip,
      missed: turning * missed,
      slipped: null,
      short: landed.short,
      carried: [hundredth(vx * fx + vz * fz), hundredth(vx * fz - vz * fx)],
    };
    landings.push(landing);
    borne.set(landed.foot.name, { landing, facing, turning });
  };
  return {
    step(centre: Vector3): void {
      trail.push([centre.x, centre.z]);
      if (trail.length > STRIDE * hz + 1) trail.shift();
      const at = world.time - from;
      if (at <= 0 || at > seconds || down !== null) return;
      if (body.body.down) {
        down = at;
        return;
      }
      since = Math.abs(wrap(asked - view.legs!.facing)) <= FACED ? since ?? at : null;
      faced ??= since;
      if (turned === null && since !== null && at - since >= STRIDE) turned = since;
      const [x, z] = trail[0]!;
      const strayed = hypot((centre.x - x) / STRIDE - way.x * pace, (centre.z - z) / STRIDE - way.z * pace);
      if (going === null && at >= STRIDE && strayed <= GOING * pace) going = at;
      const now = swingNow();
      if (swinging && now?.foot !== swinging.foot) land(swinging, at);
      if (now && now.foot !== swinging?.foot) {
        const left = borne.get(now.foot.name);
        if (left) left.landing.slipped = left.turning * degrees(left.facing - facingOf(now.foot));
        borne.delete(now.foot.name);
      }
      swinging = now;
    },
    reading: (): AboutReading => ({ faced, turned, going, down, landings }),
  };
}
