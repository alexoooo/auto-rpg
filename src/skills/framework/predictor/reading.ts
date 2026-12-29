/**
 * **A predictor as a mind reads it** (`predictedReading`): the reading an Option asks of a skill
 * (`ProfileReading`), answered by the skill's predictor (`Predictor`) collapsed once for the two
 * bodies, how they stand and the phase (`formOf`), so a question asked costs a few sums.
 */
import { asMeasured, frontOf, senseMeasured } from "../../../core/bodies/front.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { remembered } from "../../../core/remembered.ts";
import { handSet } from "../../../core/hand-set.ts";
import { STRUCK_SPANS, HELD_SPANS } from "../profile/nearest.ts";
import { bodySide, heldApart, measuredBody, type MeasuredBody } from "../profile/measured-body.ts";
import { changes, type Settings } from "../profile/lookup.ts";
import { EXIT_KEYS, type Asked, type Exit, type Postures } from "../profile/profile.ts";
import type { Expected, ProfileReading } from "../profile/reading.ts";
import { measuredFrom, type Change, type Side, type Source } from "../profile/source.ts";
import { END, formAt, formOf, carriedOf, holdsOf, numbersOf, type Form, type Predictor } from "./predictor.ts";

/** How many ranges a reading reads along its span to find the most it takes a second and its fastest blow. */
const SPAN_RANGES = handSet({
  name: "SPAN_RANGES", sort: "own",
  says: "How many ranges, evenly along a predictor's span of starts, a reading reads to find the most a strike takes a second"
    + " and its fastest blow.",
  value: 64,
});

/**
 * **What has changed since `predictor` was fitted, read at `now`** (`changes`): none where it was
 * fitted at those settings, else what differs from the first it was.
 */
export function staleOf(predictor: Predictor, now: Settings): readonly Change[] {
  let first: readonly Change[] | null = null;
  for (const was of predictor.settings) {
    const changed = changes(was, now);
    if (changed.length === 0) return changed;
    first ??= changed;
  }
  return first ?? [];
}

/**
 * **The settings `predictor` reads a mind at `now` at**: `now`'s, its reaction time the first it
 * was fitted at where `now` gives none (`Measured.reaction`).
 */
const settingsAt = (predictor: Predictor, now: Settings): Settings =>
  now.reaction !== null ? now : { ...now, reaction: predictor.settings.find((one) => one.reaction !== null)?.reaction ?? null };

/**
 * **Of `bodies`, the nearest `now`** by stature and mass, the farther of the two in its span
 * (`STRUCK_SPANS`); of those as near, the first whose hold is nearest what `now` holds (`heldApart`); null with none.
 */
function nearestOf(bodies: readonly MeasuredBody[], now: MeasuredBody): MeasuredBody | null {
  const apart = (body: MeasuredBody): number => Math.max(
    Math.abs(body.stature - now.stature) / STRUCK_SPANS.stature,
    Math.abs(body.mass - now.mass) / STRUCK_SPANS.mass,
  );
  let near: MeasuredBody | null = null;
  for (const body of bodies) {
    const nearer = !near || apart(body) < apart(near)
      || apart(body) === apart(near) && heldApart(body.held, now.held) < heldApart(near.held, now.held);
    if (nearer) near = body;
  }
  return near;
}

/**
 * **Of `bodies`, as a side of a reading of a body of `spec`** (`Side`): its own where one has its
 * stature, mass and what it holds; else the nearest (`nearestOf`), each number apart a gap, and
 * what it holds where only that differs.
 */
function sideOf(bodies: readonly MeasuredBody[], spec: BodySpec): Side {
  const now = measuredBody(spec);
  const near = nearestOf(bodies, now);
  if (!near) return { own: false, of: "no body", by: "numbers", gaps: [] };
  const side = bodySide(near, spec);
  if (!side.own || heldApart(near.held, now.held) < Infinity) return side;
  const was = carriedOf(near.held).mass;
  const is = carriedOf(now.held).mass;
  const gap = { number: "mass held, kg", measured: was, asked: is, spans: Math.abs(was - is) / HELD_SPANS.mass };
  return { ...side, own: false, gaps: [gap] };
}

/** `x` held within none and one, and at none or more. */
const share = (x: number): number => Math.min(1, Math.max(0, x));
const amount = (x: number): number => Math.max(0, x);

/**
 * **`predictor` read for a body of `striker` against one of `struck` (null with none), standing
 * as `postures`, at the settings `at`** (`ProfileReading`). Each phase's outcomes are collapsed
 * once (`formOf`), and a start is read within its span of starts (`Predictor.span`, its range at
 * the striker's stature; a start of no velocity at its trials' mean). It reaches as far as its
 * span, the farthest its trials began at the striker's stature: how landing falls away before
 * that is its outcomes' to say, and past it, it is expected to bring nothing (null). Its most a
 * second and its fastest blow are read along its span (`SPAN_RANGES`) at its trials' least, mean
 * and most velocity, closing and across, as a profile's are read from any of its trials' starts.
 * A striker with its right foot ahead reads a strike or a step as its mirror image (`asMeasured`): the `limb` is given as it was
 * measured, and here the side its foe lies on and the way it moves across are turned. A way up has no front foot, and is read as it is:
 * none is fitted by what the body holds, and one that was would have the side the body lies on turned with it.
 */
export function predictedReading(
  predictor: Predictor,
  striker: BodySpec,
  struck: BodySpec | null,
  postures: Postures,
  at: Settings,
  limb: string | null,
): ProfileReading {
  const own = striker.wounds.hp.value;
  const body = measuredBody(striker);
  const target = struck ? measuredBody(struck) : null;
  const stature = body.stature;
  const front = predictor.table === "edges" ? "left" : frontOf(striker);
  const sense = senseMeasured(front);
  const inputs = {
    numbers: numbersOf(body, target, settingsAt(predictor, at)),
    own: postures.own,
    target: asMeasured(front, postures.target),
    limb,
    holds: holdsOf(body.held),
  };
  const {
    rho: [low, high],
    closing: [closingLeast, closingMost],
    across: [acrossLeast, acrossMost],
    mean: [closing, across],
  } = predictor.span;
  /**
   * A start's range over the striker's stature and its velocity, each held within its span: a
   * reading runs along no curve past where its trials began.
   */
  const within = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
  const rhoOf = (range: number): number => within(range / stature, low, high);
  const velocityOf = (v: readonly [number, number] | undefined): readonly [number, number] =>
    v ? [within(v[0], closingLeast, closingMost), within(sense * v[1], acrossLeast, acrossMost)] : [closing, across];
  const forms = remembered((phase: string): Form => formOf(predictor, inputs, phase));
  /** What `form`'s outcome `name` reads at `rho` and the velocity, 0 where it has none. */
  const read = (form: Form, name: string, rho: number, velocity: readonly [number, number]): number => {
    const w = form.get(name);
    return w ? formAt(w, rho, velocity[0], velocity[1]) : 0;
  };
  /** The velocities the extremes are read at: its trials' least, mean and most, closing and across, the mean first. */
  const velocities = [closing, closingLeast, closingMost].flatMap((c) => [across, acrossLeast, acrossMost].map((a) => [c, a] as const));
  /** The life dealt and the cycle, s, at each of `SPAN_RANGES` ranges along the span at each of `velocities`: what the extremes read. */
  const along = remembered((phase: string) => {
    const form = forms(phase);
    return velocities.flatMap((velocity) => Array.from({ length: SPAN_RANGES }, (_, k) => {
      const rho = low + (high - low) * k / (SPAN_RANGES - 1);
      const seconds = amount(read(form, "seconds", rho, velocity));
      return { dealt: amount(read(form, "dealt", rho, velocity)), seconds, cycle: seconds + amount(read(form, "recovers", rho, velocity)) };
    }));
  });
  const reach = (): number => high * stature;
  const extremes = remembered((phase: string) => {
    let peak = 0;
    let fastest = Infinity;
    for (const point of along(phase)) {
      if (!(point.dealt > 0)) continue;
      if (point.cycle > 0) peak = Math.max(peak, point.dealt / point.cycle);
      fastest = Math.min(fastest, point.seconds);
    }
    return { peak, fastest };
  });
  const source = remembered((asked: BodySpec | null): Source => measuredFrom({
    body: sideOf(predictor.bodies, striker),
    target: asked && predictor.struck.length ? sideOf(predictor.struck, asked) : null,
  }));
  return {
    reach,
    expect(start: Asked, asked) {
      if (start.range > reach()) return null;
      const form = forms(start.phase);
      const rho = rhoOf(start.range);
      const velocity = velocityOf(start.velocity);
      const value = (name: string): number => read(form, name, rho, velocity);
      const exit: { -readonly [K in keyof Exit]: number } = {};
      for (const key of EXIT_KEYS) {
        if (form.has(`exit.${key}`)) {
          exit[key] = key === "stays" || key === "striking" ? share(value(`exit.${key}`)) : value(`exit.${key}`);
        }
      }
      const ends: { at: string; share: number }[] = [];
      for (const name of form.keys()) if (name.startsWith(END)) {
        const part = share(value(name));
        if (part > 0) ends.push({ at: name.slice(END.length), share: part });
      }
      const expected: Expected = {
        done: share(value("done")),
        dealt: asked ? amount(value("dealt")) / asked.wounds.hp.value : 0,
        taken: amount(value("taken")) / own,
        seconds: amount(value("seconds")),
        recovers: amount(value("recovers")),
        down: share(value("down")),
        ends,
        ...(Object.keys(exit).length ? { exit } : {}),
      };
      return expected;
    },
    rate(start, asked) {
      if (start.range > reach()) return null;
      const form = forms(start.phase);
      const rho = rhoOf(start.range);
      const velocity = velocityOf(start.velocity);
      const seconds = amount(read(form, "seconds", rho, velocity));
      const cycle = seconds + amount(read(form, "recovers", rho, velocity));
      return cycle > 0 && asked ? amount(read(form, "dealt", rho, velocity)) / asked.wounds.hp.value / cycle : 0;
    },
    peak: (phase, asked) => extremes(phase).peak / asked.wounds.hp.value,
    fastest: (phase) => extremes(phase).fastest,
    source: (asked) => source(asked),
    stale: (now) => staleOf(predictor, now),
  };
}
