import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const [qx, qz] = px === 0 && pz === 0 ? [place.x, place.z]
    : withinSupport(pressureRegions(balance), place.x - px / pendulum, place.z - pz / pendulum, 0);"""
b="""  // A flying step's stance moves that point along the heading by the pitch momentum the body carries past a run's at its
  // speed (`momentumOwed`), over its weight and a stance's time: forward, the ground's force line passes ahead of the
  // centre and gives the excess back; within the soles.
  const owed = momentumOwed(s, goal, underway);
  const by = owed === 0 ? 0 : -RUN_MOMENTUM.gain * owed / (s.parts().mass * gravityOf(s) * RUN_MOMENTUM.seconds);
  const regions = pressureRegions(balance);
  const [ix, iz] = px === 0 && pz === 0 ? [place.x, place.z]
    : withinSupport(regions, place.x - px / pendulum, place.z - pz / pendulum, by === 0 ? 0 : RUN_MOMENTUM.inset);
  const wx = ix + by * Math.sin(goal.heading);
  const wz = iz + by * Math.cos(goal.heading);
  const [qx, qz] = by === 0 ? [ix, iz] : withinSupport(regions, wx, wz, 0);
  (plan as unknown as { dbg: number[] }).dbg = [by, Math.hypot(qx - wx, qz - wz), owed];"""
assert s.count(a)==1; s=s.replace(a,b)
a="""/**
 * The least time, s, a pivot is chosen for"""
b="""/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; its pivot's `gain` over `seconds`. */
const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 8, gain: %s, seconds: 0.2, inset: 0.05 };

/**
 * What a flying step's stance owes the whole body's pitch momentum (`RUN_MOMENTUM`), kg m^2/s, forward: what a run carries at
 * its speed less what the body carries. None for any other step.
 */
function momentumOwed(s: CarryPiece, goal: BalanceGoal, underway: StepUnderway): number {
  const under = underway.phase === "swing" ? underway.swing : null;
  if (under === null || !("flies" in under) || under.flies === undefined) return 0;
  const { momentum: L, velocity: v } = s.state.reading;
  const carries = L.x * Math.cos(goal.heading) - L.z * Math.sin(goal.heading);
  return Math.min(RUN_MOMENTUM.rate * (Math.hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries;
}

/**
 * The least time, s, a pivot is chosen for""" % k
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
