import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("""    const lat = (path.x - c.x) * rx + (path.z - c.z) * rz + (cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;""",
 """    const L = state.reading.momentum;
    const pitched = Math.max(L.x * hz - L.z * hx - 3.3, 0);
    const further = Math.min(ahead + KK * pitched, 0.5 * reach) - ahead;
    const lat = (path.x - c.x) * rx + (path.z - c.z) * rz + (cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;""".replace("KK", k)),
("""    const below = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));
    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);""",
 """    const below = Math.sqrt(Math.max(reach * reach - (ahead + further) * (ahead + further) - lat * lat, 0));
    path.set(c.x + (ahead + further) * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + (ahead + further) * hz + lat * rz);"""),
])
