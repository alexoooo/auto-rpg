# Each flying stance's spring time, fixed at its first frame, longer by the pitch momentum it owes over GAIN (kg m^2/s per s,
# the map's dithered fit: ~190), within +-MOST s. GAIN, MOST from the environment.
import io, os
g=float(os.environ.get('GAIN','190')); most=float(os.environ.get('MOST','0.03'))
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
 "    ? springOf(r, u, bearing, plan, goal.height, stanceTime(underway, () => momentumOwed(s, goal, underway))) : null;"),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:",
 "\nconst stanceTime = (key: object, owed: () => number): number => { const G = globalThis as unknown as { st?: WeakMap<object, number> };\n"
 "  G.st ??= new WeakMap(); let d = G.st.get(key); if (d === undefined) { d = Math.min(Math.max(owed() / %g, -%g), %g); G.st.set(key, d); }\n"
 "  return d; };\n\n/** A run's pitch momentum, kg m^2/s, at its speed:" % (g, most, most)),
])
