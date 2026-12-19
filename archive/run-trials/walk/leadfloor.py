import io, sys
F = sys.argv[1]
p = 'src/control/balance/step.ts'
s = io.open(p, encoding='utf8', newline='').read()
a = "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - raibertGain(goes, v) * (goes - v), -0.5 * r), r);"
assert s.count(a) == 1
s = s.replace(a, "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - raibertGain(goes, v) * (goes - v), " + F + " * v * RAIBERT.stance / 2, -0.5 * r), r);")
io.open(p, 'w', encoding='utf8', newline='').write(s)
