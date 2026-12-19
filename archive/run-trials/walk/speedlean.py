import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else "0.035"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("  const lean = atan2(pushOf(s, goal, balance)[2], g);",
 "  const springing = underway.phase === \"swing\" && fliesOn(underway.swing) && !underway.flown;\n  const lean = springing ? %s * hypot(vel.x, vel.z) : atan2(pushOf(s, goal, balance)[2], g);" % k),
])
