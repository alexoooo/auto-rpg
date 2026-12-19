import io, sys
HOLD, INSET = sys.argv[1], sys.argv[2]   # HOLD: plain|bounded, INSET: margin|0
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
p = 'src/control/balance/carry.ts'
if HOLD == 'plain':
    edit(p, """    const speed = hypot(u.x, u.z);
    const on = speed > 0 ? Math.max((mx - r.x) * u.x + (mz - r.z) * u.z, 0) / (speed * speed) : 0;
    stood.x = mx - on * u.x;
    stood.z = mz - on * u.z;""", """    stood.x = r.x;
    stood.z = r.z;""")
if INSET == '0':
    edit(p, "withinSupport(regions, stood.x, stood.z, s.tuning.recovery?.margin ?? 0)", "withinSupport(regions, stood.x, stood.z, 0)")
