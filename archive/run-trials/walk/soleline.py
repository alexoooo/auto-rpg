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
  const front = Math.max(reachOf(sole.ends.front.middle) * (1 - SOLE_MARGIN), 0);
  const heel = Math.max(-reachOf(sole.ends.heel.middle) * (1 - SOLE_MARGIN), 0);
  const lever = Math.min(Math.max(moved, -heel), front);"""),
])
