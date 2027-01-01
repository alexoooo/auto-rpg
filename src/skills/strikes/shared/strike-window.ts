import type { BodyView, StepReading } from "../../../control/body.ts";
import { windowMiss } from "../../intent/action-window.ts";
import { hypot, sin, cos } from "../../../core/math/real.ts";
import type { Readiness } from "../../framework/action.ts";
import type { BodySense } from "../../../core/bodies/senses.ts";
import { bodyClearance, ownShapesOf, sensedNearest, type OwnSegment } from "../../locomotion/shared/navigation/sensed-bounds.ts";
import { bodyAhead } from "../../locomotion/shared/navigation/carried-clearance.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";

/** How far nearer than its stand-off a foe may come before a strike backs out from it, m. */
export const CROWDED = 0.05;

/** How far off the way to its target a body may face as it begins a strike whose stand says nothing of it, rad. */
const FACING = 0.4;

/**
 * The fastest its centre of mass may move across the ground, m/s, for balance shifting its weight
 * for a step to count as set: a stroke begun from a shift while the body still carries its walk
 * throws it over.
 */
const SHIFTING_PACE = 0.25;

/** Whether the body stands quiet enough to begin a stroke: standing, or shifting its weight no faster than `SHIFTING_PACE`. */
export const quietToStrike = (view: BodyView): boolean =>
  view.legs.phase === "stand"
  || view.legs.phase === "shift" && hypot(view.legs.velocity.x, view.legs.velocity.z) < SHIFTING_PACE;

/**
 * Where a strike is thrown from (`strikeWindow`): its stand-off and how far past it, to either side
 * and how fast it may be, and whether the balance must be quiet.
 */
interface StrikeStand {
  /** How far across the ground the head stands from the target, facing it, m. */
  readonly standOff: number;
  /** How much further it may stand, m, and how far to either side of the line it faces. */
  readonly band: number;
  readonly aside: number;
  /** How much nearer than its stand-off it may stand while the bodies are clear, m; how far off its target it may face, rad (`FACING`). */
  readonly closer?: number;
  readonly facing?: number;
  /** How far the line is set across from the head, m (a shoulder's, where the strike is squared to it). */
  readonly across: number;
  /** The fastest the body may move to be admitted, m/s; and whether its balance must be quiet (`quietToStrike`). */
  readonly pace: number;
  readonly poised: boolean;
  /** The least distance ahead of the balance centre the target may be for the two bodies to stand clear (`clearAhead`), m. */
  readonly clear: number;
  /** The body the target is on, where it is on one (`Window.on`). */
  readonly on?: string;
  /** How far past its spot toward the target a walk goes while its blow is live, m (`Window.through`). */
  readonly through?: number;
  /** How far the target goes over the ground, from the body, by the blow, m: it may be thrown from where that brings it within, too. */
  readonly comes?: readonly [x: number, z: number];
}

/**
 * **What of two bodies a strike keeps clear** (`clearAhead`): how far the striker stands out ahead
 * of its centre along a ground direction, and the foe's segments that count.
 */
export interface Clearance {
  ahead(view: BodyView, ax: number, az: number): number;
  counts(foe: BodySpec): readonly OwnSegment[];
}

/**
 * Every segment of either body kept clear: the striker's limbs as they stand (`bodyAhead`), and all of
 * the foe's. How far the striker stands out is kept while its reading stands (`StepReading`) and it
 * faces the same way: a strike tries every part of a foe so.
 */
export function bodiesClear(spec: BodySpec): Clearance {
  const aheadOf = bodyAhead(spec);
  const last = { reading: null as StepReading | null, stamp: -1, ax: NaN, az: NaN, ahead: 0 };
  return { counts: ownShapesOf, ahead: (view, ax, az) => {
    const { reading } = view;
    if (last.reading !== reading || last.stamp !== reading.stamp || last.ax !== ax || last.az !== az) {
      last.ahead = aheadOf(view, ax, az);
      last.reading = reading;
      last.stamp = reading.stamp;
      last.ax = ax;
      last.az = az;
    }
    return last.ahead;
  } };
}

/** The foe's segments but its guards (`marks.guards`), found once a spec. */
const GUARDLESS = new WeakMap<BodySpec, readonly OwnSegment[]>();

/**
 * The two trunks kept clear and the hands left to meet: the striker's trunk alone
 * (`bodyClearance`), and the foe's segments but its guards.
 */
export function trunksClear(spec: BodySpec): Clearance {
  const trunk = bodyClearance(spec);
  return { ahead: () => trunk, counts: (foe) => {
    let segments = GUARDLESS.get(foe);
    if (!segments) {
      const guards = new Set(foe.marks.guards ?? []);
      GUARDLESS.set(foe, segments = Object.freeze(ownShapesOf(foe).filter((segment) => !guards.has(segment.name))));
    }
    return segments;
  } };
}

/**
 * **How far ahead of the balance centre, facing `heading`, the mark `at` must be for the striker's
 * body to stand clear of `foe`'s**, m, as `clear` counts them (`Clearance`): how far the striker
 * stands out ahead of its centre less how far ahead of the mark the foe's body comes nearest
 * (`sensedNearest`); 0 where the mark is on no body.
 */
export function clearAhead(
  view: BodyView,
  at: readonly [number, number, number],
  heading: number,
  foe: BodySense | null,
  clear: Clearance,
): number {
  if (!foe) return 0;
  const ax = sin(heading);
  const az = cos(heading);
  return clear.ahead(view, ax, az) - sensedNearest(view, foe, clear.counts(foe.spec), at[0], at[2], ax, az);
}

/**
 * **A strike's window at `at`**, facing `heading`: the target its stand-off ahead of the head, or
 * as near as keeps the bodies clear where that is farther (no nearer than `CROWDED` less, or `closer`
 * more than that while they stand clear, no further than `band` more), within `aside` of the line it faces,
 * the body facing it and moving no faster than `pace`, on the body `on` names where it names one;
 * ready within it, or where the target `comes` within it by the blow, and quiet where `poised`; else the window to walk to.
 */
export function strikeWindow(view: BodyView, at: readonly [number, number, number], heading: number, stand: StrikeStand): Readiness {
  const dx = view.head.x - view.legs.centre.x;
  const dz = view.head.z - view.legs.centre.z;
  const ahead = dx * sin(heading) + dz * cos(heading);
  const across = dx * cos(heading) - dz * sin(heading) + stand.across;
  // Entry permits the configured approach speed and a modest bearing error before settling.
  const clear = stand.clear + CROWDED;
  const near = Math.max(stand.standOff + ahead, clear);
  const window = {
    at,
    along: [Math.max(near - (stand.closer ?? 0), clear) - CROWDED, near + stand.band] as const,
    across: [across - stand.aside, across + stand.aside] as const,
    facing: stand.facing ?? FACING,
    speed: stand.pace,
    ...(stand.on === undefined ? {} : { on: stand.on }),
    ...(stand.through === undefined ? {} : { through: stand.through }),
  };
  const missed = windowMiss(view, window, heading);
  const met = missed !== null && stand.comes
    ? { ...window, at: [at[0] + stand.comes[0], at[1], at[2] + stand.comes[1]] as const, now: at } : window;
  const miss = (met === window ? missed : windowMiss(view, met, heading)) ?? (stand.poised && !quietToStrike(view) ? "quiet" : null);
  return miss === null ? { kind: "ready", window: met } : { kind: "position", window, reason: missed ?? miss };
}
