import io
# Debug: the pitch momentum about the centre by group (left leg, right leg, arms, the rest), on the plan for the trace (plan.groups).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/sense.ts', [("  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);\n",
"""  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);
  { const vel = reading.velocity; const sp = Math.hypot(vel.x, vel.z) || 1; const out = reading.momentum.clone();
    const group = (test: (n: string) => boolean): number => { angularMomentumToRef(segments.filter((g) => test(g.spec.name)), reading.centre, vel, out, p, v, turn, target);
      return (out.x * vel.z - out.z * vel.x) / sp; };
    const leg = (side: string) => (n: string) => n.endsWith("." + side) && /^(thigh|shank|foot|toe|heel|sole)/.test(n);
    const arm = (n: string) => /^(upperArm|lowerArm|forearm|hand|arm|shoulder|clavicle|scapula)/i.test(n);
    (globalThis as unknown as { dbgL?: string }).dbgL = [group(leg("left")), group(leg("right")), group(arm),
      group((n) => !leg("left")(n) && !leg("right")(n) && !arm(n))].map((x) => x.toFixed(2)).join("|"); }
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { groups?: unknown }).groups = (globalThis as unknown as { dbgL?: string }).dbgL;\n")])
