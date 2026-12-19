import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else "1"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
('import { fliesOn, LEAST_HEIGHT, named, otherFoot } from "./step.ts";',
 'import { fliesOn, LEAST_HEIGHT, named, otherFoot, runGoes } from "./step.ts";'),
("""  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
): [number, number, number] {
  const lead = RUN_SPRING.ahead;""",
 """  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
  brake: number,
): [number, number, number] {
  const lead = RUN_SPRING.ahead;
  const hx = sin(heading);
  const hz = cos(heading);
  const along = u.x * hx + u.z * hz;
  const ahead = brake < 0 ? KK * r.y * brake / 9.81 - along * lead : 0;"""),
("""  const dx = r.x + u.x * lead + lever * sin(heading) - sole.middle.x;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead + lever * cos(heading) - sole.middle.z;""",
 """  const dx = r.x + u.x * lead + (lever + ahead) * hx - sole.middle.x;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead + (lever + ahead) * hz - sole.middle.z;"""),
("""    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }""",
 """    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, brakeOf(s, goal, swung!)) }"""),
("""/** The pelvis's turn and its up (`pelvisLean`): scratch. */""",
 """/** The acceleration along the heading a flying stance is asked to brake by, m/s^2: none while the pace holds or gains. */
function brakeOf(s: CarryPiece, goal: BalanceGoal, swing: { readonly seconds: number }): number {
  const hx = sin(goal.heading);
  const hz = cos(goal.heading);
  const v = s.state.reading.velocity.x * hx + s.state.reading.velocity.z * hz;
  const p = goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0;
  const goes = runGoes(s.work.stepTuning, p, v, swing.seconds);
  return Math.min(goes - v, 0) / swing.seconds;
}

/** The pelvis's turn and its up (`pelvisLean`): scratch. */"""),
])
s=io.open('src/control/balance/carry.ts',encoding='utf8',newline='').read().replace("KK * r.y", k + " * r.y")
io.open('src/control/balance/carry.ts','w',encoding='utf8',newline='').write(s)
