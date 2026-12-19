import io, sys
k = sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="    const ahead = Math.min(Math.max((cv.x * hx + cv.z * hz) * 0.25 / 2, 0), 0.5 * l0);\n"
assert s.count(a)==1
b=("    const Lm = (body as unknown as { state: { reading: { momentum: Vector3 } } }).state.reading.momentum;\n"
   "    const vh = Math.hypot(cv.x, cv.z);\n"
   "    const owes = Math.min(3.2 * (vh - 0.6), 3.3) - (Lm.x * hz - Lm.z * hx);\n"
   "    const ahead = Math.min(Math.max((cv.x * hx + cv.z * hz) * 0.25 / 2 + " + k + " * owes, 0), 0.5 * l0);\n")
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
