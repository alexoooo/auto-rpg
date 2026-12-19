import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, thrust: number):"),
("  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);", "  const rest = plan.rest * (rate > 0 ? 1 + thrust : 1);"),
("    ? springOf(r, u, bearing, plan, goal.height) : null;",
 """    ? springOf(r, u, bearing, plan, goal.height, (goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0)
      < reading.velocity.x * sin(goal.heading) + reading.velocity.z * cos(goal.heading) ? KK : RUN_SPRING.thrust) : null;""".replace("KK", k)),
])
