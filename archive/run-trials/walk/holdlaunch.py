import io, sys
L = sys.argv[1]
p = 'src/control/balance/carry.ts'
s = io.open(p, encoding='utf8', newline='').read()
a = "  const launches = sprung ? sprung.unloaded && u.y > 0 :"
assert s.count(a) == 1
s = s.replace(a, """  const swingSole = underway.phase === "swing" ? named(s.feet, underway.swing.foot).middle : null;
  const out = swingSole ? (swingSole.x - reading.centre.x) * sin(goal.heading) + (swingSole.z - reading.centre.z) * cos(goal.heading) : 1;
  const launches = sprung ? sprung.unloaded && u.y > 0 && out >= """ + L + """ :""")
io.open(p, 'w', encoding='utf8', newline='').write(s)
