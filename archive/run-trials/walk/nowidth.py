import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("""  const W = stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  const [ox, oz, vx, vz] = leaves""", """  const W = 0 * stepWidth(foot, Math.abs(walk[0] * rx + walk[1] * rz), T, tuning);
  const [ox, oz, vx, vz] = leaves"""),
])
