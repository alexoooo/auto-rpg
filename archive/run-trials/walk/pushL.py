import io,sys
c=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const [px, pz] = pushOf(s, goal, balance);
  // The push moves the point"""
b="""  // A flying step's stance pushes less by the pitch momentum the body carries past a run's at its speed (`momentumOwed`):
  // pushed from a sole behind its pivot, it would pitch the body on over.
  const share = Math.min(Math.max(1 + RUN_MOMENTUM.gain * momentumOwed(s, goal, underway), 0), 1);
  const [px, pz] = pushOf(s, goal, balance).map((a) => a * share);
  // The push moves the point"""
assert s.count(a)==1; s=s.replace(a,b)
a="""/**
 * The least time, s, a pivot is chosen for"""
b="""/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; its push's `gain`, a kg m^2/s. */
const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 8, gain: %s };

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
 * The least time, s, a pivot is chosen for""" % c
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
