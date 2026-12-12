/**
 * **Who drives each freedom**, said once a step by its motor (`FreedomDrives`), which the servo
 * (`servoAsk`), a motor's firm freedoms and the support's solve then read.
 */

/**
 * What drives a freedom: its muscles alone (a push), a solve of the motor's own that gives it its
 * torque (the balance's legs), or the servo toward an angle: a path's (`FreedomPath`), an
 * effector's path's (`EffectorGoal`) or the posture's. Those the servo drives are `path` and after.
 */
export const DRIVEN_BY = Object.freeze({ muscles: 0, solve: 1, path: 2, effector: 3, posture: 4 });

/**
 * **Each freedom's drive this step**, by channel: what drives it (`DRIVEN_BY`), and where the servo
 * does, the angle, rate and acceleration it asks, its response time (NaN: the motor's own) and
 * whether it is driven firm (`EffectorGoal.firm`), 1, or not, 0.
 */
export interface FreedomDrives {
  readonly by: Uint8Array;
  readonly angle: Float64Array;
  readonly rate: Float64Array;
  readonly acceleration: Float64Array;
  readonly seconds: Float64Array;
  readonly firm: Uint8Array;
}

export function freedomDrives(count: number): FreedomDrives {
  return {
    by: new Uint8Array(count), angle: new Float64Array(count), rate: new Float64Array(count),
    acceleration: new Float64Array(count), seconds: new Float64Array(count), firm: new Uint8Array(count),
  };
}

/** Freedom `i` driven by its muscles alone or by the motor's own solve (`by`): the servo leaves it be. */
export function leftBe(drives: FreedomDrives, i: number, by: number): void {
  drives.by[i] = by;
  drives.firm[i] = 0;
}

/** Freedom `i` servoed by `by` toward `angle` at `rate` and `acceleration`, in `seconds` (NaN: the motor's own), firm or not. */
export function servoed(
  drives: FreedomDrives, i: number, by: number, angle: number, rate: number, acceleration: number, seconds: number, firm: boolean,
): void {
  drives.by[i] = by;
  drives.angle[i] = angle;
  drives.rate[i] = rate;
  drives.acceleration[i] = acceleration;
  drives.seconds[i] = seconds;
  drives.firm[i] = firm ? 1 : 0;
}

/** Whether the servo drives freedom `i`. */
export const isServoed = (drives: FreedomDrives, i: number): boolean => drives.by[i]! >= DRIVEN_BY.path;

/**
 * What the servo is handed of `drives` (`servoAsk`): each freedom's angle where it drives it, and its
 * response time, rate and acceleration. Made once with the record, read each step.
 */
export function servoOf(drives: FreedomDrives): {
  readonly goal: (i: number) => number | undefined;
  readonly feed: { seconds(i: number): number | undefined; rate(i: number): number; acceleration(i: number): number };
} {
  return {
    goal: (i) => isServoed(drives, i) ? drives.angle[i]! : undefined,
    feed: {
      seconds: (i) => Number.isNaN(drives.seconds[i]!) ? undefined : drives.seconds[i]!,
      rate: (i) => drives.rate[i]!,
      acceleration: (i) => drives.acceleration[i]!,
    },
  };
}
