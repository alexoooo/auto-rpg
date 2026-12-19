import io, sys
which = sys.argv[1] if len(sys.argv) > 1 else "y"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
y = "ay + (springs ? 0 : 1) * (gain.error * (r.y - height) + gain.rate * (u.y - vel.y))"
x = "ax + (springs && %s ? 0 : 1) * (gain.error * (r.x - c.x) + gain.rate * (u.x - vel.x))" % ("true" if which == "all" else "false")
z = "az + (springs && %s ? 0 : 1) * (gain.error * (r.z - c.z) + gain.rate * (u.z - vel.z))" % ("true" if which == "all" else "false")
edit('src/control/balance/carry.ts', [
("""  aim.centre.set(ax + gain.error * (r.x - c.x) + gain.rate * (u.x - vel.x), ay + gain.error * (r.y - height) + gain.rate * (u.y - vel.y),
    az + gain.error * (r.z - c.z) + gain.rate * (u.z - vel.z));""",
"""  const under = s.state.step.underway;
  const springs = under.phase === "swing" && fliesOn(under.swing) && !under.flown && plan.push.on;
  aim.centre.set(%s, %s,
    %s);""" % (x, y, z)),
])
