import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("  task.linear.set(gain.error * (c.x - v.x * FLIGHT_SECONDS - sole.x)", "  task.linear.set(gain.error * (c.x - v.x * FLIGHT_SECONDS * KK - sole.x)".replace("KK", k)),
("    gain.error * (c.z - v.z * FLIGHT_SECONDS - sole.z)", "    gain.error * (c.z - v.z * FLIGHT_SECONDS * KK - sole.z)".replace("KK", k)),
])
