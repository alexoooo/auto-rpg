import io
p = 'src/control/balance/swing.ts'
s = io.open(p, encoding='utf8', newline='').read()
a = """    const below = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));
    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);"""
b = """    const full = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));
    const high = c.y - foot.memory.ground;
    const below = Math.min(full, Math.max(high, 0));
    const out = Math.max(ahead, Math.sqrt(Math.max(reach * reach - below * below - lat * lat, 0)));
    path.set(c.x + out * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + out * hz + lat * rz);"""
assert s.count(a) == 1
s = s.replace(a, b)
io.open(p, 'w', encoding='utf8', newline='').write(s)
