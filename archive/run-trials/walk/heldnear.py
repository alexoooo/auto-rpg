import io, sys
INSET = sys.argv[1]  # "recovery" or a number
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
p = 'src/control/balance/carry.ts'
edit(p, """  if (holds && stood.time < STAND_HELD.seconds) {
    stood.x = r.x;
    stood.z = r.z;""", """  if (holds && stood.time < STAND_HELD.seconds) {
    const past = (r.x - mx) * u.x + (r.z - mz) * u.z > 0;
    stood.x = past ? mx : r.x;
    stood.z = past ? mz : r.z;""")
inset = "(s.tuning.recovery?.margin ?? 0)" if INSET == "recovery" else INSET
edit(p, "  const [gx, gz] = holds ? withinSupport(regions, stood.x, stood.z, 0) : [mx, mz];",
        "  const [gx, gz] = holds ? withinSupport(regions, stood.x, stood.z, " + inset + ") : [mx, mz];")
