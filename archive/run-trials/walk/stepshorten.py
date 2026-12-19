# The flying step's stance time and landing chosen together at the bearer's take-off (the map): the next stance's spring time
# longer by the pitch momentum the body owes a run's (RUN_MOMENTUM) over GAIN, within +-MOST s; its landing ahead moved by the
# neutral point's share of it (speed x dT / 2, Raibert), so the stance stays centred on its sole.
import io, os
g=float(os.environ.get('GAIN','190')); most=float(os.environ.get('MOST','0.03'))
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);",
 "    const L = state.reading.momentum;\n"
 "    const runs = goes < speed ? 0 : Math.min(3.2 * (Math.hypot(cv.x, cv.z) - 0.6), 3.3);\n"
 "    const dT = Math.min(Math.max((runs - (L.x * cos(heading) - L.z * sin(heading))) / %g, -%g), 0 * %g);\n"
 "    (state.plan as unknown as { nextT?: number }).nextT = dT;\n"
 "    const ahead = Math.min(Math.max(speed * (RUN_SPRING.seconds + dT) / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);" % (g, most, most)),
])
edit('src/control/balance/carry.ts', [
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, dT = 0):"),
("  const w = Math.PI / RUN_SPRING.seconds;\n  const force = w * w * (rest - length)",
 "  const w = Math.PI / (RUN_SPRING.seconds + dT);\n  const force = w * w * (rest - length)"),
("    ? springOf(r, u, bearing, plan, goal.height) : null;",
 "    ? springOf(r, u, bearing, plan, goal.height, stanceTime(underway, () => (plan as unknown as { nextT?: number }).nextT ?? 0)) : null;"),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:",
 "\nconst stanceTime = (key: object, chosen: () => number): number => { const G = globalThis as unknown as { st?: WeakMap<object, number> };\n"
 "  G.st ??= new WeakMap(); let d = G.st.get(key); if (d === undefined) { d = chosen(); G.st.set(key, d); }\n"
 "  return d; };\n\n/** A run's pitch momentum, kg m^2/s, at its speed:"),
])
