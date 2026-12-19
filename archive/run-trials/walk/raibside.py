import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("""  let tx = lx + a * ux + sign * W / 2 * rx;
  let tz = lz + a * uz + sign * W / 2 * rz;""",
"""  const sx = (vx - v * ux) * RAIBERT.stance / 2;
  const sz = (vz - v * uz) * RAIBERT.stance / 2;
  let tx = lx + a * ux + sx + sign * W / 2 * rx;
  let tz = lz + a * uz + sz + sign * W / 2 * rz;"""),
])
