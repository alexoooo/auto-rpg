# Each flying stance's spring time, fixed at its first frame, longer by K s a radian the pelvis leans short of the lean its push
# asks (the map: 0.01 s more stance, about 2 degrees more lean at the next take-off), within +-MOST s.
import io, os
k=float(os.environ.get('K','0.29')); most=float(os.environ.get('MOST','0.02'))
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, dT = 0):"),
("  const w = Math.PI / RUN_SPRING.seconds;\n  const force = w * w * (rest - length)",
 "  const w = Math.PI / (RUN_SPRING.seconds + dT);\n  const force = w * w * (rest - length)"),
("    ? springOf(r, u, bearing, plan, goal.height) : null;",
 "    ? springOf(r, u, bearing, plan, goal.height, stanceTime(underway, () => Math.min(Math.max(%g * (lean - pelvisLean(s, goal.heading)), -%g), %g))) : null;" % (k, most, most)),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:",
 "\nconst stanceTime = (key: object, chosen: () => number): number => { const G = globalThis as unknown as { st?: WeakMap<object, number> };\n"
 "  G.st ??= new WeakMap(); let d = G.st.get(key); if (d === undefined) { d = chosen(); G.st.set(key, d); }\n"
 "  return d; };\n\n/** A run's pitch momentum, kg m^2/s, at its speed:"),
])
