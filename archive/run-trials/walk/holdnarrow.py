import io, sys
d = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    const lat = (path.x - c.x) * rx + (path.z - c.z) * rz + (cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;",
 "    const lat = (foot.side === \"right\" ? %s : -%s) + (cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;" % (d, d))])
