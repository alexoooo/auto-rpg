import io, sys
gain = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max((cv.x * hx + cv.z * hz) * RUN_SPRING.seconds / 2, 0), 0.5 * reach);",
 """    const ask = state.step.striding;
    const forward = cv.x * hx + cv.z * hz;
    const asked = ask ? ask[0] * hx + ask[1] * hz : 0;
    const ahead = Math.min(Math.max(forward * RUN_SPRING.seconds / 2 - %s * (asked - forward), 0), 0.5 * reach);""" % gain)])
