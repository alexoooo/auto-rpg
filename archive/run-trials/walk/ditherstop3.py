# The stop's flying steps (the pace asked 0.5 m/s or more below the speed) on main as it is, , each given a known random
# offset at the stop map's scale, recorded on the plan: dA the landing ahead (+-0.04 m); dS [the push line's lever
# (+-0.03 m), the spring's time (+-0.015 s), its thrust (+-0.02), the lead (+-0.015 s)]. 
# Not to land: it reads the run's choices causally.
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
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach);",
 "    const dA = (ask ? ask[0] * hx + ask[1] * hz : 0) < speed - 0.5 ? dithOf(underway)[0]! * 0.08 : 0;\n"
 "    (state.plan as unknown as { dA?: number }).dA = dA;\n"
 "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach) + dA;"),
("/** `value` within `spec`'s range less `spare` at each end;", helper + "\n/** `value` within `spec`'s range less `spare` at each end;"),
])
edit('src/control/balance/carry.ts', [
("heading: number, over: number,\n): [number, number, number] {\n  const lead = RUN_SPRING.ahead + RUN_BRAKE.lead * over;",
 "heading: number, over: number, dL = 0, dLead = 0,\n): [number, number, number] {\n  const lead = RUN_SPRING.ahead + RUN_BRAKE.lead * over + dLead;"),
("  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);",
 "  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most) + dL;"),
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, over: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, over: number, dT = 0, dP = 0):"),
("1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over : 1);", "1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over + dP : 1);"),
("  const w = Math.PI / (RUN_SPRING.seconds - ", "  const w = Math.PI / (RUN_SPRING.seconds + dT - "),
("    ? springOf(r, u, bearing, plan, goal.height, slowing) : null;",
 "    ? springOf(r, u, bearing, plan, goal.height, slowing, dd[2]! * 0.03, dd[3]! * 0.04) : null;\n"
 "  if (sprungNow) (plan as unknown as { dS?: number[] }).dS = [dd[1]! * 0.06, dd[2]! * 0.03, dd[3]! * 0.04, dd[4]! * 0.03];"),
("  const sprungNow = flying && underway.phase",
 "  const dd = slowing >= 0.5 ? dithOf(underway) : [0, 0, 0, 0, 0];\n  const sprungNow = flying && underway.phase"),
("goal.heading, slowing) }", "goal.heading, slowing, dd[1]! * 0.06, dd[4]! * 0.03) }"),
("\n/** A run's pitch momentum, kg m^2/s, at its speed:", "\n" + helper + "\n/** A run's pitch momentum, kg m^2/s, at its speed:"),
])
