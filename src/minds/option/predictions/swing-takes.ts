import type { BodySense } from "../../../core/bodies/senses.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { cos, hypot, sin } from "../../../core/math/real.ts";
import type { Vec3 } from "../../../core/quantity.ts";
import { deepFreeze } from "../../../core/state.ts";
import type { Swing } from "../../../skills/framework/action.ts";
import { bodySide, validBodies, type MeasuredBody } from "../../../skills/framework/profile/measured-body.ts";
import { firstCrossing, swungFrom } from "../../../skills/perception/sweep.ts";
import { surfaceBound } from "../../../skills/perception/openings.ts";
import type { SwingTakes } from "../contract/predictors.ts";
import { handed } from "./strike-outcome.ts";

/** **The strikes whose swings were followed**, by skill (`Measured.skill`), and the data each is read from. */
export const SWING_TAKES = deepFreeze({ "low-kick/swing": "low-kick-takes" } as const);

/**
 * **Where one swing went** against the part it was sent at: how far off its path, m, to its limb's side (`out`), up and ahead, and
 * how much of the path it went along, of 1.
 */
interface SwingDraw {
  readonly out: number;
  readonly up: number;
  readonly ahead: number;
  readonly along: number;
}

/**
 * **Where a strike's swings went and what they took** of foes lying, as an asset holds it: which bodies swung (`bodies`) and which
 * were struck (`foes`), a swing each of `draws`. `takes` are the hit points taken by those that met each
 * part first, by the part's name with no side, `missed` by those that met none.
 */
export interface SwingTakesFit {
  readonly origin: string;
  readonly bodies: readonly MeasuredBody[];
  readonly foes: readonly MeasuredBody[];
  readonly draws: readonly SwingDraw[];
  readonly takes: Readonly<Record<string, number>>;
  readonly missed: number;
}

/** Whether `value` is a strike's swings as followed. */
export const validSwingTakes = (value: unknown): value is SwingTakesFit => {
  const v = value as SwingTakesFit | null;
  return !!v && typeof v === "object" && validBodies(v.bodies) && validBodies(v.foes)
    && Array.isArray(v.draws) && v.draws.length > 0
    && v.draws.every((draw) => [draw.out, draw.up, draw.ahead, draw.along].every((one) => Number.isFinite(one)))
    && !!v.takes && Object.values(v.takes).every((one) => Number.isFinite(one)) && Number.isFinite(v.missed);
};

/** Whether `spec` is one of the bodies `measured`. */
const among = (measured: readonly MeasuredBody[], spec: BodySpec): boolean => measured.some((body) => bodySide(body, spec).own);

/**
 * **What a swing takes on average, over where such swings went** (`SwingTakes`), for the body `body`, from `fits` by skill: the
 * swing is made again along each path one was measured to take, at the foe lying as it does, and brings what those that met the
 * same part first took. It answers only for bodies and foes that were measured.
 */
export function swingTakes(fits: Readonly<Record<string, SwingTakesFit>>, body: BodySpec): SwingTakes {
  return (skill, limb) => {
    const fit = fits[skill];
    if (!fit || !among(fit.bodies, body)) return null;
    const side = handed(limb);
    const most = Math.max(fit.missed, ...Object.values(fit.takes));
    return (foe) => {
      if (!foe.down || !among(fit.foes, foe.spec)) return null;
      const hp = foe.spec.wounds.hp.value;
      return {
        most: most / hp,
        from: (swing, x, z, face) => mean(fit, foe, swing, side, x, z, face) / hp,
      };
    };
  };
}

/** The hit points `swing` takes of `foe` on average over `fit`'s draws, made on the side `side` from (`x`, `z`) facing `face`. */
function mean(fit: SwingTakesFit, foe: BodySense, swing: Swing, side: number, x: number, z: number, face: number): number {
  const samples = swungFrom(swing, x, z, face);
  const forward = sin(face);
  const right = cos(face);
  // A ball round the whole path: a part whose own ball is clear of it is met by no swing along it.
  const [cx, cy, cz] = samples[samples.length >> 1]!.points[0]!;
  const radius = Math.max(...samples.flatMap(({ points }) => points.map((p) => hypot(p[0] - cx, p[1] - cy, p[2] - cz))));
  const parts = [...foe.segments].map(([name, sense]) => ({ name, sense, bound: surfaceBound(foe, name) + radius }));
  let sum = 0;
  for (const { out, up, ahead, along } of fit.draws) {
    const dx = side * out * right + ahead * forward;
    const dz = ahead * right - side * out * forward;
    const near = parts.filter(({ sense: { position }, bound }) => {
      const px = position.x - cx - dx;
      const py = position.y - cy - up;
      const pz = position.z - cz - dz;
      return px * px + py * py + pz * pz <= bound * bound;
    });
    if (near.length === 0) {
      sum += fit.missed;
      continue;
    }
    const gone = samples.slice(0, Math.max(2, 1 + Math.ceil(along * (samples.length - 1))));
    const hit = firstCrossing({ ...foe, segments: new Map(near.map(({ name, sense }) => [name, sense])) }, gone.map(({ time, points }) => ({
      time, points: points.map(([px, h, pz]): Vec3 => [px + dx, h + up, pz + dz]),
    })), false);
    sum += hit ? fit.takes[hit.segment.split(".")[0]!] ?? fit.missed : fit.missed;
  }
  return sum / fit.draws.length;
}
