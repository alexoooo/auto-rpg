# The flying stance's spring time by the speed alone (the map's feedforward): RUN_SPRING.seconds at 2.6 m/s and under, shorter by
# K s a m/s over it.
import io, os
k=float(os.environ.get('K','0.005'))
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("  const w = Math.PI / RUN_SPRING.seconds;\n  const force = w * w * (rest - length)",
 "  const w = Math.PI / (RUN_SPRING.seconds - %g * Math.max(hypot(u.x, u.z) - 2.6, 0));\n  const force = w * w * (rest - length)" % k),
])
