import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const lean = atan2(pushOf(s, goal, balance)[2], g);"""
b="""  // A flying step's stance aims the whole body's pitch momentum at what a run carries at its speed (`RUN_MOMENTUM`): its
  // lean, which the stance holds the trunk at, eased back by what it carries past that, forward by what it falls short.
  const under = underway.phase === "swing" ? underway.swing : null;
  const runs = under !== null && "flies" in under && under.flies !== undefined;
  const L = s.state.reading.momentum;
  const v = s.state.reading.velocity;
  const carries = runs ? L.x * Math.cos(goal.heading) - L.z * Math.sin(goal.heading) : 0;
  const owed = runs ? Math.min(RUN_MOMENTUM.rate * (Math.hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries : 0;
  const lean = atan2(pushOf(s, goal, balance)[2], g) + RUN_MOMENTUM.gain * owed;"""
assert s.count(a)==1; s=s.replace(a,b)
a="""/**
 * The least time, s, a pivot is chosen for"""
b="""/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; its lean's `gain`, rad a kg m^2/s. */
const RUN_MOMENTUM = { rate: 3.2, from: 0.6, most: 8, gain: %s };

/**
 * The least time, s, a pivot is chosen for""" % k
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
