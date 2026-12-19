# The fast row's flying swings, not slowing, each given known random offsets, recorded on the plan (plan.dH): the hold's start
# (tau 0.5 +- 0.1) and the held foot's depth (+-0.02 m, up positive). Applied after the fast row's patches. Not to land.
import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
helper = ("const dithOf = (key: object): number[] => { const G = globalThis as unknown as { dith?: WeakMap<object, number[]> };\n"
  "  G.dith ??= new WeakMap(); let d = G.dith.get(key); if (!d) { d = [0, 1, 2, 3, 4].map(() => Math.random() * 2 - 1);\n"
  "    G.dith.set(key, d); } return d; };\n")
edit('src/control/balance/swing.ts', [
("  if (held || flies && tau >= 0.5) {\n",
 "  const fast = flies && (striding ? striding[0] * sin(heading) + striding[1] * cos(heading) : 0)\n"
 "    >= reading.velocity.x * sin(heading) + reading.velocity.z * cos(heading) - 0.5;\n"
 "  const dH = fast ? [dithOf(underway)[0]! * 0.1, dithOf(underway)[1]! * 0.02] : [0, 0];\n"
 "  (state.plan as unknown as { dH?: number[] }).dH = dH;\n"
 "  if (held || flies && tau >= 0.5 + dH[0]!) {\n"),
("    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);",
 "    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late + dH[1]!, c.z + ahead * hz + lat * rz);"),
("/** `value` within `spec`'s range less `spare` at each end;", helper + "\n/** `value` within `spec`'s range less `spare` at each end;"),
])
