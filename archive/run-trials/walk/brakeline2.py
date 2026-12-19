import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);""",
 """  const reachOf = (end: Vector3): number => (end.x - sole.middle.x) * sin(heading) + (end.z - sole.middle.z) * cos(heading);
  const front = braking ? Math.max(reachOf(sole.ends.front.middle) * (1 - SOLE_MARGIN), 0) : RUN_LINE.most;
  const heel = braking ? Math.max(-reachOf(sole.ends.heel.middle) * (1 - SOLE_MARGIN), 0) : RUN_LINE.most;
  const lever = Math.min(Math.max(moved, -heel), front);"""),
("""  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
): [number, number, number] {""",
 """  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
  braking: boolean,
): [number, number, number] {"""),
("""aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading)""",
 """aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading,
      (goal.walk ? goal.walk[0] * sin(goal.heading) + goal.walk[1] * cos(goal.heading) : 0) < reading.velocity.x * sin(goal.heading) + reading.velocity.z * cos(goal.heading))"""),
])
