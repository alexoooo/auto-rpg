import io,sys
tau=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const ax = sprung ? fx + sprung.a[0] : walkX;"""
b="""  // A flying step's stance pushes on by the pitch momentum the body carries past a run's at its speed (`momentumOwed`): the
  // ground's force at the sole below the centre turns the body back by its height times the force along the ground.
  const back = sprung ? -momentumOwed(s, goal, underway) / (RUN_MOMENTUM.seconds * s.parts().mass * gravityOf(s) / pendulum) : 0;
  const ax = sprung ? fx + sprung.a[0] + back * Math.sin(goal.heading) : walkX;"""
assert s.count(a)==1; s=s.replace(a,b)
a="""  const az = sprung ? fz + sprung.a[2] : walkZ;"""
b="""  const az = sprung ? fz + sprung.a[2] + back * Math.cos(goal.heading) : walkZ;"""
assert s.count(a)==1; s=s.replace(a,b)
a="""/**
 * The least time, s, a pivot is chosen for"""
b="""/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; taken up over `seconds`. */
const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 8, seconds: %s };

/**
 * What a flying step's stance owes the whole body's pitch momentum (`RUN_MOMENTUM`), kg m^2/s, forward: what a run carries at
 * its speed less what the body carries. None for any other step.
 */
function momentumOwed(s: CarryPiece, goal: BalanceGoal, underway: StepUnderway): number {
  if (underway.phase !== "swing" || underway.flown) return 0;
  const under = underway.swing;
  if (!("flies" in under) || under.flies === undefined) return 0;
  const { momentum: L, velocity: v } = s.state.reading;
  const carries = L.x * Math.cos(goal.heading) - L.z * Math.sin(goal.heading);
  return Math.min(RUN_MOMENTUM.rate * (Math.hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries;
}

/**
 * The least time, s, a pivot is chosen for""" % tau
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
