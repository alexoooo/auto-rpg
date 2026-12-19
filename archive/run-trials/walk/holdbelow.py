import io, sys
d = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);",
 "    path.set(c.x + ahead * hx + lat * rx, Math.max(c.y - below, foot.memory.ground - DD) - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);".replace("DD", d)),
])
