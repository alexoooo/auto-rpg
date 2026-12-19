import io
# Debug (after dbgL): the yaw momentum about the centre by group (left leg, right leg, arms, the rest) and the whole (plan.yaw).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/sense.ts', [("""      group((n) => !leg("left")(n) && !leg("right")(n) && !arm(n))].map((x) => x.toFixed(2)).join("|"); }""",
"""      group((n) => !leg("left")(n) && !leg("right")(n) && !arm(n))].map((x) => x.toFixed(2)).join("|");
    const yaw = (test: (n: string) => boolean): number => { angularMomentumToRef(segments.filter((g) => test(g.spec.name)), reading.centre, vel, out, p, v, turn, target); return out.y; };
    (globalThis as unknown as { dbgY?: string }).dbgY = [yaw(leg("left")), yaw(leg("right")), yaw(arm),
      yaw((n) => !leg("left")(n) && !leg("right")(n) && !arm(n)), reading.momentum.y].map((x) => x.toFixed(2)).join("|"); }""")])
edit('src/control/balance/carry.ts', [("  (s.state.plan as unknown as { groups?: unknown }).groups = (globalThis as unknown as { dbgL?: string }).dbgL;\n",
"""  (s.state.plan as unknown as { groups?: unknown }).groups = (globalThis as unknown as { dbgL?: string }).dbgL;
  (s.state.plan as unknown as { yaw?: unknown }).yaw = (globalThis as unknown as { dbgY?: string }).dbgY;
""")])
