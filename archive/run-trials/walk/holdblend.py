import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("  if (flies && underway.flown) {\n    const { centre: c, velocity: cv } = state.reading;",
 "  if (flies && (underway.flown || tau >= KK)) {\n    const { centre: c, velocity: cv } = state.reading;".replace("KK", k)),
("    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n    along.copyFrom(cv);\n    accel.setAll(0);",
 "    const pathY = path.y;\n    const alongY = along.y;\n    const accelY = accel.y;\n    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n    along.copyFrom(cv);\n    accel.setAll(0);\n    if (!underway.flown && pathY > path.y) {\n      const w = Math.min(Math.max((tau - KK) / (1 - KK), 0), 1);\n      path.y = pathY + w * (path.y - pathY);\n      along.y = alongY + w * (along.y - alongY);\n      accel.y = accelY + w * (accel.y - accelY);\n    }".replace("KK", k)),
])
