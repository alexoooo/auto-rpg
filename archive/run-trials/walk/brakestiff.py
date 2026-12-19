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
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, stiff = 1):"),
("  const w = Math.PI / RUN_SPRING.seconds;", "  const w = Math.PI / (RUN_SPRING.seconds * stiff);"),
("springOf(r, u, bearing, plan, goal.height)", "springOf(r, u, bearing, plan, goal.height, brakeOf(s, goal, swung!) < 0 ? KK : 1)".replace("KK", k)),
])
