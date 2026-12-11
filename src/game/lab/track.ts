/**
 * **The Locomotion scenario's tracks**: closed paths across the ground, laid end to end from straights,
 * arcs and corners, each starting at the origin facing +z, where the lab builds its body. A heading is the
 * lab's: 0 faces +z and it grows to the right, the right of a heading h being (cos h, -sin h); an
 * arc of positive curvature turns right.
 *
 * Free of the page.
 */
import { LAB_TURN_RATE } from "./balance-mode.ts";
import { cos, sin } from "../../core/math/real.ts";

/**
 * A piece of a track: a straight, an arc turning at `curvature` (1/m, positive to the right), or a
 * corner, where the way turns by `turn` (rad, positive to the right) in no length at all.
 */
type Piece =
  | { readonly kind: "straight"; readonly metres: number }
  | { readonly kind: "arc"; readonly metres: number; readonly curvature: number }
  | { readonly kind: "corner"; readonly metres: 0; readonly turn: number };

/** Where a track is at an arc length: across the ground (x, z), m, its heading, rad, and its curvature, 1/m. */
interface TrackPoint {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly curvature: number;
}

export interface Track {
  /** Its length, m: an arc length wraps at it. */
  readonly length: number;
  /** The track `s` metres along it from its start. */
  at(s: number): TrackPoint;
  /** Which of its pieces, by their order, is `s` metres along it: past a corner, the piece after it. */
  piece(s: number): number;
  /** Each piece's length, m, in order. */
  readonly lengths: readonly number[];
  /** How far along it each corner is, m, in order. */
  readonly corners: readonly number[];
  /**
   * The arc length of the track's point nearest (x, z), searched from `back` metres behind `near`
   * to `ahead` in front of it, wrapped into [0, length). A window, not the whole track: where a
   * track passes near itself (the shuttle's two straights), the whole track's nearest point can be
   * on the other side.
   */
  nearest(x: number, z: number, near: number, back?: number, ahead?: number): number;
}

/** Lay `pieces` end to end from the origin, facing +z. */
export function trackOf(pieces: readonly Piece[]): Track {
  const starts: { readonly s: number; readonly x: number; readonly z: number; readonly heading: number }[] = [];
  let s = 0;
  let x = 0;
  let z = 0;
  let heading = 0;
  const along = (piece: Piece, t: number, x0: number, z0: number, h0: number): TrackPoint => {
    switch (piece.kind) {
      case "straight": return { x: x0 + t * sin(h0), z: z0 + t * cos(h0), heading: h0, curvature: 0 };
      case "arc": {
        // The integral of (sin h, cos h) as h turns at k: ((cos h0 - cos h) / k, (sin h - sin h0) / k).
        const k = piece.curvature;
        const h = h0 + k * t;
        return { x: x0 + (cos(h0) - cos(h)) / k, z: z0 + (sin(h) - sin(h0)) / k, heading: h, curvature: k };
      }
      // A corner has no length: at it, the way is already the next piece's.
      case "corner": return { x: x0, z: z0, heading: h0 + piece.turn, curvature: 0 };
      default: {
        const never: never = piece;
        throw new Error(`no piece ${String(never)}`);
      }
    }
  };
  for (const piece of pieces) {
    starts.push({ s, x, z, heading });
    const end = along(piece, piece.metres, x, z, heading);
    s += piece.metres;
    x = end.x;
    z = end.z;
    heading = end.heading;
  }
  const length = s;
  const piece = (arc: number): number => {
    const w = ((arc % length) + length) % length;
    // The last piece starting at or before `w`: past a corner, the piece after it.
    let i = starts.length - 1;
    while (i > 0 && starts[i]!.s > w) i--;
    return i;
  };
  const at = (arc: number): TrackPoint => {
    const w = ((arc % length) + length) % length;
    const i = piece(w);
    const start = starts[i]!;
    return along(pieces[i]!, w - start.s, start.x, start.z, start.heading);
  };
  const gap = (arc: number, px: number, pz: number): number => {
    const p = at(arc);
    const dx = p.x - px;
    const dz = p.z - pz;
    return dx * dx + dz * dz;
  };
  return {
    length, at, piece, lengths: pieces.map((p) => p.metres),
    corners: pieces.flatMap((p, i) => p.kind === "corner" ? [starts[i]!.s] : []),
    nearest(px, pz, near, back = 0.5, ahead = 1) {
      // A centimetre's scan of the window, then a millimetre's about the best of it.
      let best = near - back;
      let least = Infinity;
      for (let arc = near - back; arc <= near + ahead; arc += 0.01) {
        const g = gap(arc, px, pz);
        if (g < least) {
          least = g;
          best = arc;
        }
      }
      for (let arc = best - 0.01; arc <= best + 0.01; arc += 0.001) {
        const g = gap(arc, px, pz);
        if (g < least) {
          least = g;
          best = arc;
        }
      }
      return ((best % length) + length) % length;
    },
  };
}

/**
 * The big circle's radius by default, m: about 25 m a lap. Walked at
 * 0.5 m/s it asks the heading to turn 0.125 rad/s, inside the turn each body holds walking at its
 * fastest (`Body.envelope`, `assets/skills/locomotion/balance/walk-envelope.json`). The scenario's slider sets another.
 */
const CIRCLE_RADIUS = 4;
/**
 * The walking pace of a turn on the balance, m/s: slow enough that `LAB_TURN_RATE`
 * (`balance-mode.ts`) is inside every body's envelope, and that each human takes the shuttle's
 * half-turns from standing; faster, a human falls or pivots off the turn.
 */
const TURN_PACE = 0.3;

/** The shuttle's straight by default, m: the scenario's slider sets another. */
const SHUTTLE_METRES = 6;
/**
 * The shuttle's half-turn's radius, m: the arc a body walking `TURN_PACE` and turning at
 * `LAB_TURN_RATE` walks.
 */
const SHUTTLE_TURN_RADIUS = TURN_PACE / LAB_TURN_RATE;

/** The square's and the diamond's side by default, m: the scenario's slider sets another. */
const SQUARE_SIDE = 6;

export const TRACK_IDS = ["circle", "shuttle", "square", "diamond"] as const;
type TrackId = (typeof TRACK_IDS)[number];

/** A circle of `radius`, m, turning right. */
const circle = (radius: number): readonly Piece[] => [{ kind: "arc", metres: 2 * Math.PI * radius, curvature: 1 / radius }];
/** Straight back and forth, `metres` each way, turning round at each end on the shuttle's half-turn. */
const shuttle = (metres: number): readonly Piece[] => [0, 1].flatMap((): Piece[] => [
  { kind: "straight", metres },
  { kind: "arc", metres: Math.PI * SHUTTLE_TURN_RADIUS, curvature: 1 / SHUTTLE_TURN_RADIUS },
]);
/** A square of `side`, m, turning right at each corner: walked facing +z, forward, right, back and left. */
const square = (side: number): readonly Piece[] => [0, 1, 2, 3].flatMap((k): Piece[] =>
  [...(k > 0 ? [{ kind: "corner", metres: 0, turn: Math.PI / 2 } as const] : []), { kind: "straight", metres: side }]);
/**
 * The square of `side`, m, turned an eighth to the right: walked facing +z, its ways are forward and
 * right, back and right, back and left, and forward and left, as W+D, S+D, S+A and W+A ask.
 */
const diamond = (side: number): readonly Piece[] => [{ kind: "corner", metres: 0, turn: Math.PI / 4 }, ...square(side)];

interface TrackInfo {
  readonly name: string;
  /** Its pieces at its default size. */
  readonly pieces: readonly Piece[];
  /** A track that comes in sizes: what its size is, its range, m, and its pieces at a size. */
  readonly size?: {
    readonly name: string;
    readonly least: number;
    readonly most: number;
    readonly metres: number;
    of(metres: number): readonly Piece[];
  };
  /**
   * The heading it is walked facing, rad, whichever way it goes: the body steps forward, sideways
   * and back along it. None, and it is walked facing along it.
   */
  readonly facing?: number;
}

export const TRACKS: Readonly<Record<TrackId, TrackInfo>> = {
  circle: {
    name: "Circle",
    pieces: circle(CIRCLE_RADIUS),
    size: { name: "Radius", least: 2, most: 40, metres: CIRCLE_RADIUS, of: circle },
  },
  shuttle: {
    name: "Back and forth",
    pieces: shuttle(SHUTTLE_METRES),
    size: { name: "Distance", least: 2, most: 100, metres: SHUTTLE_METRES, of: shuttle },
  },
  square: {
    name: "Square, W D S A",
    pieces: square(SQUARE_SIDE),
    size: { name: "Side", least: 2, most: 20, metres: SQUARE_SIDE, of: square },
    facing: 0,
  },
  diamond: {
    name: "Diamond, W+D S+D S+A W+A",
    pieces: diamond(SQUARE_SIDE),
    size: { name: "Side", least: 2, most: 20, metres: SQUARE_SIDE, of: diamond },
    facing: 0,
  },
};
