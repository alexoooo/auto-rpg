import io, sys
k = sys.argv[1]  # scale of the excess lever moved onto the heel
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);
  const dx = r.x + u.x * lead + lever * sin(heading) - sole.middle.x;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead + lever * cos(heading) - sole.middle.z;""",
"""  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);
  const heel = sole.ends.heel.middle;
  const back = hypot(heel.x - sole.middle.x, heel.z - sole.middle.z);
  const share = back > 0 ? Math.min(KK * Math.max(moved - RUN_LINE.most, 0) / back, 1) : 0;
  const ox = sole.middle.x + share * (heel.x - sole.middle.x);
  const oz = sole.middle.z + share * (heel.z - sole.middle.z);
  const dx = r.x + u.x * lead + lever * sin(heading) - ox;
  const dy = r.y + u.y * lead;
  const dz = r.z + u.z * lead + lever * cos(heading) - oz;""".replace("KK", k)),
])
