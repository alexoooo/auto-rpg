# Each flying step's choices get a known random offset (scale DITHER env, default 1), recorded on the plan: dA the landing
# ahead (m), dS [the push line's lever (m), the spring's time (s)]. Not to land: it reads the map's choice effects causally.
import io, os
k=float(os.environ.get('DITHER','1'))
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
helper = ("\nconst dithOf = (key: object): number[] => { const G = globalThis as unknown as { dith?: WeakMap<object, number[]> };\n"
  "  G.dith ??= new WeakMap(); let d = G.dith.get(key); if (!d) { d = [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1];\n"
  "    G.dith.set(key, d); } return d; };\n")
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);",
 "    const dA = dithOf(underway)[0]! * 0.04 * %g;\n    (state.plan as unknown as { dA?: number }).dA = dA;\n"
 "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach) + dA;" % k),
("/** `value` within `spec`'s range less `spare` at each end;", helper.lstrip("\n") + "\n/** `value` within `spec`'s range less `spare` at each end;"),
])
edit('src/control/balance/carry.ts', [
("function aimedAhead(\n  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,\n): [number, number, number] {",
 "function aimedAhead(\n  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, dL = 0,\n): [number, number, number] {"),
("  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);",
 "  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most) + dL;"),
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, dT = 0):"),
("  const w = Math.PI / RUN_SPRING.seconds;\n  const force = w * w * (rest - length)",
 "  const w = Math.PI / (RUN_SPRING.seconds + dT);\n  const force = w * w * (rest - length)"),
("    ? springOf(r, u, bearing, plan, goal.height) : null;",
 "    ? springOf(r, u, bearing, plan, goal.height, dithOf(underway)[2]! * 0.015 * %g) : null;\n"
 "  if (sprungNow) (plan as unknown as { dS?: number[] }).dS = [dithOf(underway)[1]! * 0.03 * %g, dithOf(underway)[2]! * 0.015 * %g];" % (k, k, k)),
("aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }",
 "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, dithOf(underway)[1]! * 0.03 * %g) }" % k),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:", helper + "\n/** A run's pitch momentum, kg m^2/s, at its speed:"),
])
