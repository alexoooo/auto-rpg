import { derive, type Quantity } from "../../core/quantity.ts";

/** The four ways a walk is measured: forward, to the right, back and to the left. */
const WAYS = ["forward", "right", "back", "left"] as const;
type Way = (typeof WAYS)[number];

/**
 * Measured walking and turning limits supplied by a locomotion's calibration provider.
 * Control asks for a pace or heading within these limits; the provider owns the body,
 * loadout, assistance and harness conditions under which the measurements apply.
 */
export interface WalkEnvelope {
  /**
   * The fastest walk held each way, m/s: forward, to the right, back and to the left, the pace the
   * body went, no faster than asked, at the fastest speed at which every one of that way's trials
   * held (`fastestEvery`; `envelopePace` reads between them), so that no reader asks or prices a
   * pace it does not reach. Where the asset measured no way by itself, each is its one fastest walk.
   */
  readonly ways: { readonly [W in Way]: Quantity<number> };
  /**
   * At each speed of the gait battery up to its fastest walk forward (`ways.forward`), slowest
   * first: the fastest the heading turned while the body walked forward at that speed or a faster one, and
   * held enough of the times it was tried, rad/s. A turn held at a walk is held at a slower one, so
   * a slow speed at which a turn failed says nothing against a faster one.
   */
  readonly turns: readonly { readonly speed: Quantity<number>; readonly turn: Quantity<number> }[];
  /**
   * Each way's trials, where the asset measured each way by itself: at each speed of the gait
   * battery, slowest first, how many of that way's walks held of how many it walked, and the pace
   * the slowest of those that held went, no faster than asked (`went`). `ways` reads them by the
   * rule; a caller that would go faster than that reads what it risks (`envelopePace`'s share).
   * Null where the asset did not keep them.
   */
  readonly tried: {
    readonly speeds: readonly Quantity<number>[];
    readonly trials: Quantity<number>;
    readonly held: { readonly [W in Way]: readonly Quantity<number>[] };
    readonly went: { readonly [W in Way]: readonly Quantity<number>[] };
  } | null;
}

/** Admission for an explicitly supplied calibration: finite nonnegative limits and ordered turn speeds. */
export function validWalkEnvelope(value: unknown): value is WalkEnvelope {
  if (!value || typeof value !== "object") return false;
  const envelope = value as WalkEnvelope;
  const quantity = (q: unknown, unit: string): boolean => !!q && typeof q === "object"
    && (q as Quantity<number>).unit === unit && Number.isFinite((q as Quantity<number>).value) && (q as Quantity<number>).value >= 0;
  if (!envelope.ways || !WAYS.every(way => quantity(envelope.ways[way], "m/s"))) return false;
  if (!Array.isArray(envelope.turns) || !envelope.turns.every((row, i) => row && quantity(row.speed, "m/s") && quantity(row.turn, "rad/s")
    && (i === 0 || row.speed.value > envelope.turns[i - 1]!.speed.value))) return false;
  const tried = envelope.tried;
  return tried === null || !!tried && Array.isArray(tried.speeds) && quantity(tried.trials, "1") && tried.trials.value > 0
    && tried.speeds.every(speed => quantity(speed, "m/s")) && !!tried.held && !!tried.went
    && WAYS.every(way => {
      const counts = tried.held[way];
      const paces = tried.went[way];
      return Array.isArray(counts) && counts.length === tried.speeds.length
        && counts.every(count => quantity(count, "1") && count.value <= tried.trials.value)
        && Array.isArray(paces) && paces.length === tried.speeds.length
        && paces.every((pace, i) => quantity(pace, "m/s") && pace.value <= tried.speeds[i]!.value);
    });
}

/**
 * The fastest pace `envelope` holds walking `forward` m/s ahead and `right` m/s to the right, m/s: on
 * the ellipse through the fastest walks of the two ways that walk lies between (`WalkEnvelope.ways`),
 * so a walk asked past it keeps its way at the most that way holds. A way that held no speed holds
 * none, nor does any walk with a share of it. Given a `share` under 1, each way's fastest is the
 * fastest speed at which at least that share of its trials held (`WalkEnvelope.tried`), where it
 * is faster than the rule's: the pace a caller asks that accepts the rest falling.
 */
export function envelopePace(envelope: WalkEnvelope, forward: number, right: number, share = 1): number {
  const along = risked(envelope, forward >= 0 ? "forward" : "back", share);
  const across = risked(envelope, right >= 0 ? "right" : "left", share);
  if (along === across) return along;
  const speed = Math.sqrt(forward * forward + right * right);
  if (speed === 0) return Math.min(along, across);
  const u = forward / along;
  const v = right / across;
  return speed / Math.sqrt((forward === 0 ? 0 : u * u) + (right === 0 ? 0 : v * v));
}

/**
 * The fastest pace `envelope` holds going `forward` and `right` m/s of a heading: as `envelopePace`
 * reads that way, or, for legs that turn onto a way rather than walk across it (`turnsOnto`, as a
 * run), along the heading, where they will go it.
 */
export function gaitPace(envelope: WalkEnvelope, forward: number, right: number, turnsOnto = false, share = 1): number {
  if (!turnsOnto) return envelopePace(envelope, forward, right, share);
  return envelopePace(envelope, Math.sqrt(forward * forward + right * right), 0, share);
}

/**
 * The fastest pace walks `way` went at a speed at which at least `share` of them held, or by the
 * rule (`WalkEnvelope.ways`) where that is faster, m/s.
 */
function risked({ ways, tried }: WalkEnvelope, way: Way, share: number): number {
  let fastest = ways[way].value;
  if (share >= 1 || !tried) return fastest;
  const counts = tried.held[way];
  const trials = tried.trials.value;
  for (let i = 0; i < counts.length; i++) if (counts[i]!.value >= share * trials) fastest = Math.max(fastest, tried.went[way][i]!.value);
  return fastest;
}

/**
 * The fastest turn `envelope` holds walking at `speed`, rad/s: that of the slowest speed of its table
 * at or above `speed`, taking a turn held at a walk as held at any slower one; past its fastest walk
 * forward, that walk's; with no walk forward held, none.
 */
export function turnAt(envelope: WalkEnvelope, speed: number): number {
  const turns = envelope.turns;
  if (turns.length === 0) return 0;
  return (turns.find((t) => t.speed.value >= speed) ?? turns[turns.length - 1]!).turn.value;
}

/** The fastest speed of `envelope`'s table at which it held a turn, m/s; 0 if it held none. */
function fastestTurning(envelope: WalkEnvelope): number {
  let fastest = 0;
  for (const t of envelope.turns) if (t.turn.value > 0) fastest = Math.max(fastest, t.speed.value);
  return fastest;
}

/**
 * How fast a walk by `envelope` goes at `speed` while it still has to turn toward the way it is
 * asked to face, m/s. Where the table turns at that speed, `speed` stays as it is. Where it turns
 * none, the walk drops to the fastest pace it turns at (`fastestTurning`); otherwise it could never
 * turn.
 */
export function steeredPace(envelope: WalkEnvelope, speed: number): number {
  return turnAt(envelope, speed) === 0 ? Math.min(speed, fastestTurning(envelope)) : speed;
}

/**
 * The fastest pace at which `envelope`'s turns carry the body round a bend of `radius` m, m/s: over
 * its table, the most of each speed or what its turn carries round the bend, whichever is less
 * (walking no faster than a speed, the body turns as fast as it turned there: `turnAt`). A straight
 * (`radius` Infinity) asks no turn, so its table does not limit the pace along it.
 */
export function paceRound(envelope: WalkEnvelope, radius: number): number {
  if (radius === Infinity) return Infinity;
  return Math.max(0, ...envelope.turns.map((t) => Math.min(t.speed.value, paceOfTurn(t.turn.value, radius))));
}

/** The pace a turn of `turn` rad/s carries round a bend of `radius` m, m/s: on a straight, any. */
export function paceOfTurn(turn: number, radius: number): number {
  return radius === Infinity ? Infinity : turn * radius;
}

/**
 * `envelope` for the body's other side: what it held to the right, held to the left. Its turns are
 * the least of both ways already.
 */
export function mirroredEnvelope(envelope: WalkEnvelope): WalkEnvelope {
  const across = <T>({ right, left, ...rest }: { readonly [W in Way]: T }) => ({ ...rest, right: left, left: right });
  const { ways, tried, turns } = envelope;
  return { ways: across(ways), tried: tried && { ...tried, held: across(tried.held), went: across(tried.went) }, turns };
}

/**
 * The slower of `a` and `b`, measured at the same speeds: each way, at each speed and at each turn, the lesser of the two, and no
 * turn past the last speed either of them turned at.
 */
export function slowerEnvelope(a: WalkEnvelope, b: WalkEnvelope): WalkEnvelope {
  const lesser = (one: Quantity<number>, other: Quantity<number>): Quantity<number> =>
    derive(one.unit, "the lesser of the two measured", [one, other], (x, y) => Math.min(x, y));
  const eachWay = <T>(make: (way: Way) => T) =>
    ({ forward: make("forward"), right: make("right"), back: make("back"), left: make("left") });
  const [first, second] = [a.tried, b.tried];
  // Trials held are compared by their share, where the two walked a different number of them.
  const held = (one: Quantity<number>, other: Quantity<number>): Quantity<number> => derive("1", "the lesser share of the two held",
    [one, first!.trials, other, second!.trials], (x, n, y, m) => Math.min(x, y * n / m));
  return {
    ways: eachWay((way) => lesser(a.ways[way], b.ways[way])),
    tried: first && second && {
      speeds: first.speeds,
      trials: first.trials,
      held: eachWay((way) => first.held[way].map((one, i) => held(one, second.held[way][i]!))),
      went: eachWay((way) => first.went[way].map((one, i) => lesser(one, second.went[way][i]!))),
    },
    turns: a.turns.slice(0, b.turns.length).map(({ speed, turn }, i) => ({ speed, turn: lesser(turn, b.turns[i]!.turn) })),
  };
}

/**
 * `envelope` for a gait `quick` times as quick as the one it was measured on (a hasted body's,
 * `quickness`, `src/skills/locomotion/run/run/gait-scale.ts`): every speed and turn it holds, and every pace it
 * tried, that many times as fast; `envelope` itself at 1.
 */
export function quickened(envelope: WalkEnvelope, quick: number): WalkEnvelope {
  if (quick === 1) return envelope;
  const faster = (q: Quantity<number>): Quantity<number> => {
    return derive(q.unit, "quickened as the gait is by the body's haste", [q], (v) => v * quick);
  };
  const { ways, tried, turns } = envelope;
  return {
    ways: { forward: faster(ways.forward), right: faster(ways.right), back: faster(ways.back), left: faster(ways.left) },
    tried: tried && {
      ...tried,
      speeds: tried.speeds.map(faster),
      went: {
        forward: tried.went.forward.map(faster),
        right: tried.went.right.map(faster),
        back: tried.went.back.map(faster),
        left: tried.went.left.map(faster),
      },
    },
    turns: turns.map(({ speed, turn }) => ({ speed: faster(speed), turn: faster(turn) })),
  };
}
