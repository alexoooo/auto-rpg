import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'
edit(p, "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, over: number):",
        "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, over: number, short = 0):")
edit(p, "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over : 1);",
        "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over + " + K + " * short : 1);")
edit(p, "    ? springOf(r, u, bearing, plan, goal.height, slowing) : null;",
        "    ? springOf(r, u, bearing, plan, goal.height, slowing, Math.max((goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0) - (u.x * hx + u.z * hz), 0)) : null;")
