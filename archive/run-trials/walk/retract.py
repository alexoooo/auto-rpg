import io, sys
rate = sys.argv[1]
p = 'src/control/balance/swing.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = ('    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n'
       '    along.copyFrom(cv);\n')
assert s.count(old) == 1, 'hold'
new = ('    const back = !slowing && underway.flown && cv.y < 0 ? ' + rate + ' * -cv.y / 9.81 : 0;\n'
       '    path.set(c.x + (ahead - back) * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + (ahead - back) * hz + lat * rz);\n'
       '    along.copyFrom(cv);\n'
       '    if (back > 0) along.set(along.x - ' + rate + ' * hx, along.y, along.z - ' + rate + ' * hz);\n')
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
