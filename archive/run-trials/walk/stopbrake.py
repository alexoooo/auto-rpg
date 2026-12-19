# A stop's flying stance: the push's lead L s per m/s of shortfall further ahead (brakes); its spring's time SP s and its
# thrust TP per m/s of shortfall (pitch held forward); TOP: the walk takes the stride back under its fastest pace + TOP.
import io, os
L=os.environ.get('L','0.05'); SP=os.environ.get('SP','0'); TP=os.environ.get('TP','0'); TOP=os.environ.get('TOP')
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,\n): [number, number, number] {\n  const lead = RUN_SPRING.ahead;",
 "  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, short: number,\n): [number, number, number] {\n  const lead = RUN_SPRING.ahead + %s * short;" % L),
("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
 "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, short = 0):"),
("  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);\n  const w = Math.PI / RUN_SPRING.seconds;",
 "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust + %s * short : 1);\n  const w = Math.PI / (RUN_SPRING.seconds + %s * short);" % (TP, SP)),
("""  const sprungNow = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan, goal.height) : null;""",
"""  const shortNow = Math.max(u.x * sin(goal.heading) + u.z * cos(goal.heading)
    - (goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0), 0);
  const sprungNow = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan, goal.height, shortNow) : null;"""),
("aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }",
 "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, shortNow) }"),
])
if TOP:
    edit('src/control/balance/step.ts', [("        && (along > top || wanted > top);", "        && (along > top + %s || wanted > top);" % TOP)])
