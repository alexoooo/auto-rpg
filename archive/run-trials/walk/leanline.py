import io, sys
K = sys.argv[1]; most = sys.argv[2]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const owedNow = sprungNow ? momentumOwed(s, goal, underway) : 0;""",
"""  const tilt = sprungNow ? turnOfToRef(s.pelvis, LEANQ) : null;
  const upAxis = tilt ? LEANV.set(0, 1, 0).applyRotationQuaternionToRef(tilt, LEANV) : null;
  const leanNow = upAxis ? atan2(upAxis.x * sin(goal.heading) + upAxis.z * cos(goal.heading), upAxis.y) : 0;
  const leanAsked = sprungNow ? atan2(pushOf(s, goal, balance)[2], gravityOf(s)) : 0;
  const owedNow = sprungNow ? momentumOwed(s, goal, underway) + KK * (leanAsked - leanNow) : 0;""".replace("KK", K)),
("""/** The heading's right and the lean's turn about it (`turnRoot`): scratch. */""",
 """const LEANQ = new Quaternion();
const LEANV = new Vector3();
/** The heading's right and the lean's turn about it (`turnRoot`): scratch. */"""),
])
