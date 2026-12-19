import io, sys
most = sys.argv[1]   # the farthest the line passes the centre, m
keepback = len(sys.argv) > 2 and sys.argv[2] == "back"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
reps = [
("""function aimedAhead(a: [number, number, number], r: Vector3, u: Vector3, sole: FootState): [number, number, number] {
  const lead = RUN_SPRING.ahead;
  const dx = r.x + u.x * lead - sole.middle.x;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead - sole.middle.z;
  const k = hypot(a[0], a[1], a[2]) / hypot(dx, dy, dz);""",
"""function aimedAhead(a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number): [number, number, number] {
  const f = mass * hypot(a[0], a[1], a[2]);
  const length = hypot(r.x - sole.middle.x, r.y, r.z - sole.middle.z);
  const lever = f > 0 ? Math.min(Math.max(-owed / RUN_MOMENTUM.seconds / f * length / r.y, -MOST), MOST) : 0;
  const dx = r.x + lever * sin(heading) - sole.middle.x;
  const dy = r.y;
  const dz = r.z + lever * cos(heading) - sole.middle.z;
  const k = hypot(a[0], a[1], a[2]) / hypot(dx, dy, dz);""".replace("MOST", most)),
("""  const sprung = sprungNow && bearing ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing) } : null;""",
 """  const owedNow = sprungNow ? momentumOwed(s, goal, underway) : 0;
  const sprung = sprungNow && bearing ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owedNow, s.parts().mass, goal.heading) } : null;"""),
]
if not keepback:
    reps.append(("""  const back = sprung ? -momentumOwed(s, goal, underway) / (RUN_MOMENTUM.seconds * s.parts().mass * gravityOf(s) / pendulum) : 0;""",
                 """  const back = 0 * pendulum;"""))
edit('src/control/balance/carry.ts', reps)
