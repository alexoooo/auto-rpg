import io,sys
k, band = sys.argv[1], sys.argv[2]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const lean = atan2(pushOf(s, goal, balance)[2], g);"""
b="""  const lean = atan2(pushOf(s, goal, balance)[2], g) + RUN_MOMENTUM.gain * momentumOwed(s, goal, underway);"""
assert s.count(a)==1; s=s.replace(a,b)
a="""/**
 * The least time, s, a pivot is chosen for"""
b="""/**
 * A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; its lean's `gain`, rad a
 * kg m^2/s; and the `band` within it a flying step's stance takes off.
 */
const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 8, gain: %s, band: %s };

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
 * The least time, s, a pivot is chosen for""" % (k, band)
assert s.count(a)==1; s=s.replace(a,b)
a="""(r.y >= high && (vy >= launch || peaked) || reached)"""
b="""(r.y >= high && (vy >= launch || peaked) && Math.abs(momentumOwed(s, goal, underway)) <= RUN_MOMENTUM.band || reached)"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
