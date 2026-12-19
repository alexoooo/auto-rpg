import io
def edit(p, pairs):
    s=io.open(p,encoding='utf8',newline='').read()
    for old,new in pairs:
        c=s.count(old); assert c==1,(p,old[:80],c); s=s.replace(old,new)
    io.open(p,'w',encoding='utf8',newline='').write(s)
S='src/control/balance/step.ts'
edit(S,[
("""  readonly start: readonly [number, number];
}

/** How finely, s, a walk's step under way""","""  readonly start: readonly [number, number];
  /** How much of the swing's end the body flies, s (`Walked.flight`); none, a foot is down throughout. */
  readonly flight?: number;
}

/** How finely, s, a walk's step under way"""),
# stepsWithin
("""function stepsWithin(
  feet: readonly FootState[], v: number, ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
): boolean {""","""function stepsWithin(
  feet: readonly FootState[], v: number, ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
  flight: number,
): boolean {"""),
("""    const { swing, transfer } = stepTimes(foot, v, tuning);
    const T = swing + transfer;
    const W = stepWidth(foot, aside, T, tuning);
    const dx = v * ux * T + sign * W * rx;
    const dz = v * uz * T + sign * W * rz;
    const reached = reachableStep({
      foot,
      dx,
      dz,
      cx: dx / 2,
      cz: dz / 2,""","""    const { swing, transfer } = stepTimes(foot, v, tuning);
    const T = flight > 0 ? swing : swing + transfer;
    const W = stepWidth(foot, aside, T, tuning);
    const dx = v * ux * T + sign * W * rx;
    const dz = v * uz * T + sign * W * rz;
    const ax = v * ux * flight / 2;
    const az = v * uz * flight / 2;
    const reached = reachableStep({
      foot,
      dx,
      dz,
      cx: dx / 2 + ax,
      cz: dz / 2 + az,"""),
("""    if (bearingShare(bearer, dx / 2, dz / 2, rx, rz, -sign, hip, bend, tuning.reserve) < 1) return false;
  }
  return true;
}
""","""    if (bearingShare(bearer, dx / 2 - ax, dz / 2 - az, rx, rz, -sign, hip, bend, tuning.reserve) < 1) return false;
  }
  return true;
}

/** The most of a swing's end a stride that flies flies, s (`StepTuning.flight`): its rise's, falling under `g`; 0 if it does not. */
function flightMost(tuning: StepTuning, g: number): number {
  return tuning.flight ? 2 * tuning.flight.rise / g : 0;
}

/**
 * Whether the legs step a walk's steady steps at `v` (`stepsWithin`) with a foot down throughout,
 * or flying the most of each that the stride flies (`flightMost`): the ground flown lands the step
 * on as far from a stance no longer, and the body flies over the bearer, not past the leg's reach.
 */
function stridesWithin(
  feet: readonly FootState[], v: number, ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
  g: number,
): boolean {
  if (stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend, 0)) return true;
  const most = flightMost(tuning, g);
  return most > 0 && stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend, most);
}
"""),
("""function fastestPace(
  feet: readonly FootState[], ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null,
): number {""","""function fastestPace(
  feet: readonly FootState[], ux: number, uz: number, heading: number, tuning: StepTuning, hip: number, bend: number | null, g: number,
): number {"""),
("""    if (stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend)) low = v; else high = v;""",
 """    if (stridesWithin(feet, v, ux, uz, heading, tuning, hip, bend, g)) low = v; else high = v;"""),
("""  tuning: StepTuning, bend: number | null, low: number, high: number,
): number {
  if (stepsWithin(feet, v, ux, uz, heading, tuning, high, bend)) return high;
  if (!stepsWithin(feet, v, ux, uz, heading, tuning, low, bend)) return low;
  while (high - low > HEIGHT_STEP) {
    const hip = (low + high) / 2;
    if (stepsWithin(feet, v, ux, uz, heading, tuning, hip, bend)) low = hip; else high = hip;""","""  tuning: StepTuning, bend: number | null, low: number, high: number, g: number,
): number {
  if (stridesWithin(feet, v, ux, uz, heading, tuning, high, bend, g)) return high;
  if (!stridesWithin(feet, v, ux, uz, heading, tuning, low, bend, g)) return low;
  while (high - low > HEIGHT_STEP) {
    const hip = (low + high) / 2;
    if (stridesWithin(feet, v, ux, uz, heading, tuning, hip, bend, g)) low = hip; else high = hip;"""),
("""    const fastest = fastestPace(s.feet, ux, uz, heading, stepTuning, low, bend);""",
 """    const g = gravityOf(s);
    const fastest = fastestPace(s.feet, ux, uz, heading, stepTuning, low, bend, g);"""),
("""walkHeight(s.feet, ux, uz, speed, heading, stepTuning, bend, low, hip);""","""walkHeight(s.feet, ux, uz, speed, heading, stepTuning, bend, low, hip, g);"""),
# walkStep
("""  const T = stepTimes(foot, hypot(walk[0], walk[1]), tuning).swing;
  const w = pendulumRate(g, centre.y - b.y);
  const grow = exp(w * T);""","""  const T = stepTimes(foot, hypot(walk[0], walk[1]), tuning).swing;
  // A swing whose end is flown (`WalkAsk.flight`): the body falls about the bearing sole for the
  // stance before it, and through it the capture point goes on at the walk's pace.
  const tf = ask.flight ?? 0;
  const w = pendulumRate(g, centre.y - b.y);
  const grow = exp(w * (T - tf));"""),
("""  const run = under ? exp(w * Math.max(under.remaining, 0)) : grow;""","""  const stance = under ? Math.max(under.remaining - tf, 0) : T - tf;
  const flown = under ? Math.min(Math.max(under.remaining, 0), tf) : tf;
  const fx = walk[0] * flown;
  const fz = walk[1] * flown;
  const run = exp(w * stance);"""),
("""  // Ahead of the new foot by the walk's distance over a swing over exp(w T) - 1, and in from it by
  // the width over exp(w T) + 1: along the walk each step goes the same way, across it they alternate.
  const nx = walk[0] * T / (grow - 1) - sign * W * rx / (grow + 1);
  const nz = walk[1] * T / (grow - 1) - sign * W * rz / (grow + 1);""","""  // Ahead of the new foot by the walk's distance over a stance over exp(w T) - 1, T the stance's, and
  // in from it by the width over exp(w T) + 1: along the walk each step goes the same way, across it they alternate.
  const nx = walk[0] * (T - tf) / (grow - 1) - sign * W * rx / (grow + 1);
  const nz = walk[1] * (T - tf) / (grow - 1) - sign * W * rz / (grow + 1);"""),
("""  const [px, pz] = under && under.remaining < tuning.horizon ? [under.pivot.x, under.pivot.z]
    : pivotWithin([bearingOf(bearer)], xi, zi, (sx + nx + shx - xi * run) / (1 - run), (sz + nz + shz - zi * run) / (1 - run), 0);
  const ex = px + (xi - px) * run - shx;
  const ez = pz + (zi - pz) * run - shz;""","""  const [px, pz] = under && under.remaining - tf < tuning.horizon ? [under.pivot.x, under.pivot.z]
    : pivotWithin([bearingOf(bearer)], xi, zi, (sx + nx + shx - fx - xi * run) / (1 - run), (sz + nz + shz - fz - zi * run) / (1 - run), 0);
  const ex = px + (xi - px) * run + fx - shx;
  const ez = pz + (zi - pz) * run + fz - shz;"""),
("""    if (!steady) return [dx / 2, dz / 2];
    const swing = under ? Math.max(under.remaining, 0) : T;
    return centreAtLanding(b, centre, velocity, w, px, pz, 0, px, pz, swing);
  };""","""    if (!steady) return [dx / 2, dz / 2];
    const [cx, cz] = centreAtLanding(b, centre, velocity, w, px, pz, 0, px, pz, stance);
    return [cx + fx, cz + fz];
  };"""),
("""      shift: !steady,
      capture,
      wanted,""","""      shift: !steady,
      capture,
      wanted,
      ...(tf > 0 ? { flight: tf } : {}),"""),
# reachablePace
("""    return (tuning.transfer && last ? transferStep(planned) : walkStep(planned)).within;""","""    return strideStep(planned).within;"""),
("""        return (stepTuning.transfer && step.stride ? transferStep(at) : walkStep(at)).within;""","""        return strideStep(at).within;"""),
("""        planned = { whose: "walk", swing: quick?.step ?? (stepTuning.transfer && step.stride ? transferStep(ask) : walkStep(ask)).step };""",
 """        planned = { whose: "walk", swing: quick?.step ?? strideStep(ask).step };"""),
("""      return own.transfer !== undefined && own.transfer ? transferStep(ask) : walkStep(ask);""",
 """      return own.transfer !== undefined && own.transfer ? transferStep(ask) : walkStep({ ...ask, flight: own.flight });"""),
("""function reachablePace(""","""/** How finely, s, a walk's step finds the flight it takes (`strideStep`): a numeric setting. */
const FLIGHT_STEP = 0.005;

/**
 * A walk's step: its foot down throughout, with a double support where the stride has one
 * (`transferStep`) or not (`walkStep`); or, where the leg does not reach that and the stride flies
 * (`StepTuning.flight`), a step on from the one before whose swing's end is flown, the least flight
 * its leg reaches up to the most the stride flies (`flightMost`). The ground flown makes up what the
 * leg's reach is short of the pace by.
 */
function strideStep(ask: WalkAsk): Planned<WalkSwing | TransferSwing> {
  const down = ask.tuning.transfer && ask.last ? transferStep(ask) : walkStep(ask);
  const most = flightMost(ask.tuning, ask.g);
  if (down.within || !ask.last || most === 0 || !walkStep({ ...ask, flight: most }).within) return down;
  let low = 0;
  let high = most;
  while (high - low > FLIGHT_STEP) {
    const mid = (low + high) / 2;
    if (walkStep({ ...ask, flight: mid }).within) high = mid; else low = mid;
  }
  return walkStep({ ...ask, flight: high });
}

function reachablePace("""),
# takeOff
("""function takeOff(s: StepPiece, underway: StepUnderway): void {
  const { flight } = s.work.stepTuning;
  const walk = s.state.step.striding;
  if (flight === undefined || !walk || underway.phase !== "swing" || underway.whose !== "walk" || !underway.lifted || underway.flown) return;
  if (hypot(walk[0], walk[1]) < flight.pace || underway.time < underway.swing.seconds / 2) return;""","""function takeOff(s: StepPiece, underway: StepUnderway): void {
  if (underway.phase !== "swing" || underway.whose !== "walk" || !underway.lifted || underway.flown) return;
  const flight = underway.swing.flight ?? 0;
  if (flight === 0 || underway.time < (underway.swing.seconds - flight) / 2) return;"""),
(""" * A walk's swing goes into flight (`Swinging.flown`) once its bearer's sole has left the ground in
 * the swing's second half, where its stance pushes it off (`pushOf`), its step planned at a pace
 * (`StepState.striding`) no slower than its stride flies from (`StepTuning.flight`): from then""",""" * A walk's swing planned to fly (`Walked.flight`) goes into flight (`Swinging.flown`) once its
 * bearer's sole has left the ground in its stance's second half, where it pushes it off (`pushOf`): from then"""),
])
G='src/control/balance/goal.ts'
edit(G,[
("""  readonly lean: readonly [number, number];
  /**
   * A walk's step ends on its time""","""  readonly lean: readonly [number, number];
  /**
   * How much of the swing's end the body flies, s (`StepTuning.flight`, `strideStep`): the stance
   * before it pushes it off (`pushOf`), and from its take-off no sole bears to the landing
   * (`Swinging.flown`); none, a foot is down throughout.
   */
  readonly flight?: number;
  /**
   * A walk's step ends on its time"""),
("""  readonly handover?: undefined;
  readonly lean?: undefined;
  readonly early?: undefined;
}""","""  readonly handover?: undefined;
  readonly lean?: undefined;
  readonly early?: undefined;
  readonly flight?: undefined;
}"""),
("""  readonly handover?: undefined;
  readonly lean?: undefined;
}""","""  readonly handover?: undefined;
  readonly lean?: undefined;
  readonly flight?: undefined;
}"""),
])
edit('src/control/balance/carry.ts',[
("""/**
 * The plan's push up through the second half of a flying stride's swing (`StepTuning.flight`): the
 * acceleration that has it rising at the stride's `rise` as the swing ends, from its rate `rate`
 * now, so the bearer leaves the ground and the body flies; -Infinity where the stride does not fly.
 */
function pushOf(s: CarryPiece, underway: StepUnderway, rate: number, dt: number): number {
  const { flight } = s.work.stepTuning;
  const walk = s.state.step.striding;
  if (!flight || !walk || underway.phase !== "swing" || underway.whose !== "walk" || underway.flown) return -Infinity;
  const left = underway.swing.seconds - underway.time;
  if (hypot(walk[0], walk[1]) < flight.pace || left > underway.swing.seconds / 2) return -Infinity;
  return (flight.rise - rate) / Math.max(left, dt);
}""","""/**
 * The plan's push up through the second half of a flying step's stance (`Walked.flight`): the
 * acceleration that has it rising as the stance ends at the rate that flies it the step's flight,
 * from its rate `rate` now, so the bearer leaves the ground; -Infinity where the step does not fly.
 */
function pushOf(s: CarryPiece, underway: StepUnderway, rate: number, dt: number): number {
  if (underway.phase !== "swing" || underway.whose !== "walk" || underway.flown) return -Infinity;
  const flight = underway.swing.flight ?? 0;
  const stance = underway.swing.seconds - flight;
  const left = stance - underway.time;
  if (flight === 0 || left > stance / 2) return -Infinity;
  return (gravityOf(s) * flight / 2 - rate) / Math.max(left, dt);
}"""),
])
edit('src/control/balance/tuning.ts',[
("""  /**
   * A stride that flies: from the walk asked `pace`, m/s, its stance pushes the body up through the
   * second half of each swing to rise at `rise`, m/s, as the swing ends, and the swing goes into
   * flight (`Swinging.flown`) once its bearer's sole has left the ground; none, a swing never flies.
   */
  readonly flight?: { readonly pace: number; readonly rise: number };""","""  /**
   * A stride that flies: a walk's step its leg does not reach with a foot down flies the least of its
   * swing's end that makes it up (`strideStep`), its stance pushing the body off rising at up to
   * `rise`, m/s, which flies it 2 `rise` / g s at most; none, a foot is always down.
   */
  readonly flight?: { readonly rise: number };"""),
("""      && step.flight.pace > 0 && step.flight.rise > 0);""","""      && step.flight.rise > 0);"""),
])
edit('src/skills/locomotion/run/run/gait-scale.ts',[
("""{ flight: { pace: stride.flight.pace * k / time, rise: stride.flight.rise * k / time } }""","""{ flight: { rise: stride.flight.rise * k / time } }"""),
])
edit('src/skills/locomotion/run/index.ts',[("flight: { pace: 1.5, rise: 0.5 }","flight: { rise: 0.5 }")])
