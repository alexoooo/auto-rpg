# A stop's flying steps (the pace asked 0.5 m/s or more below the speed) each given a known random offset, recorded on the plan:
# dA the landing ahead (+-0.08 m), dS [the push line's lever (+-0.06 m), the spring's time (+-0.03 s), its thrust (+-0.04)].
# Not to land: it reads the stop's choices causally.
import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
helper = ("const dithOf = (key: object): number[] => { const G = globalThis as unknown as { dith?: WeakMap<object, number[]> };\n"
  "  G.dith ??= new WeakMap(); let d = G.dith.get(key); if (!d) { d = [0, 1, 2, 3, 4].map(() => Math.random() * 2 - 1);\n"
  "    G.dith.set(key, d); } return d; };\n")
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);",
 "    const dA = (ask ? ask[0] * hx + ask[1] * hz : 0) < speed - 0.5 ? dithOf(underway)[0]! * 0.08 : 0;\n"
 "    (state.plan as unknown as { dA?: number }).dA = dA;\n"
 "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach) + dA;"),
("/** `value` within `spec`'s range less `spare` at each end;", helper + "\n/** `value` within `spec`'s range less `spare` at each end;"),
])
edit('src/control/balance/carry.ts', [
("function aimedAhead(\n  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,\n): [number, number, number] {",
 "function aimedAhead(\n  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, dL = 0, dLead = 0,\n): [number, number, number] {"),
("  const lead = RUN_SPRING.ahead;", "  const lead = RUN_SPRING.ahead + dLead;"),
("  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);",
 "  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most) + dL;"),
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, dT = 0, dP = 0):"),
("  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);\n  const w = Math.PI / RUN_SPRING.seconds;",
 "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust + dP : 1);\n  const w = Math.PI / (RUN_SPRING.seconds + dT);"),
("""  const sprungNow = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan, goal.height) : null;""",
"""  const askedNow = goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0;
  const dd = askedNow < hypot(u.x, u.z) - 0.5 ? dithOf(underway) : [0, 0, 0, 0, 0];
  const sprungNow = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan, goal.height, dd[2]! * 0.03, dd[3]! * 0.04) : null;
  if (sprungNow) (plan as unknown as { dS?: number[] }).dS = [dd[1]! * 0.06, dd[2]! * 0.03, dd[3]! * 0.04, dd[4]! * 0.03];"""),
("aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }",
 "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, dd[1]! * 0.06, dd[4]! * 0.03) }"),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:", "\n" + helper + "\n/** A run's pitch momentum, kg m^2/s, at its speed:"),
])
