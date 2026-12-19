import io, sys
INSET = sys.argv[1]
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
p = 'src/control/balance/carry.ts'
edit(p, """  if (holds && stood.time < STAND_HELD.seconds) {
    stood.x = r.x;
    stood.z = r.z;""", """  if (holds && stood.time < STAND_HELD.seconds) {
    const speed = hypot(u.x, u.z);
    const ex = mx - r.x;
    const ez = mz - r.z;
    const ahead = speed > 0 ? Math.max((ex * u.x + ez * u.z) / speed, 0) : 0;
    stood.x = mx - (speed > 0 ? ahead * u.x / speed : 0);
    stood.z = mz - (speed > 0 ? ahead * u.z / speed : 0);""")
edit(p, "  const [gx, gz] = holds ? withinSupport(regions, stood.x, stood.z, 0) : [mx, mz];",
        "  const [gx, gz] = holds ? withinSupport(regions, stood.x, stood.z, " + INSET + ") : [mx, mz];")
