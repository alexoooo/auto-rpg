# A flying stance asked a pace below its speed aims its push L s per m/s of that shortfall less far ahead, down to -ahead
# (behind the plan); with TOP, the walk takes the stride back under its fastest pace + TOP.
import io, os
L=os.environ.get('L','0.05'); TOP=os.environ.get('TOP')
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,\n): [number, number, number] {\n  const lead = RUN_SPRING.ahead;",
 "  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, short: number,\n): [number, number, number] {\n  const lead = Math.max(RUN_SPRING.ahead - %s * short, -RUN_SPRING.ahead);" % L),
("aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }",
 "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading,\n      Math.max(u.x * sin(goal.heading) + u.z * cos(goal.heading) - (goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0), 0)) }"),
])
if TOP:
    edit('src/control/balance/step.ts', [("        && (along > top || wanted > top);", "        && (along > top + %s || wanted > top);" % TOP)])
