import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/swing.ts', """    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);
    along.copyFrom(cv);""", """    path.set(c.x + ahead * hx + lat * rx - cv.x * late, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz - cv.z * late);
    along.copyFrom(cv);
    if (late > 0) {
      along.x = 0;
      along.z = 0;
    }""")
