import io
# Debug: the held flying swing's path height, the plan's reach, below and late each tick (plan.dbgW, read in balance.ask).
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a)
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/swing.ts', "    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n",
"    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n"
"    (globalThis as unknown as { dbgW?: string }).dbgW = `${foot.name}:${path.y.toFixed(3)}:${reach.toFixed(3)}:${below.toFixed(3)}:${late.toFixed(3)}:${ahead.toFixed(3)}:${tau.toFixed(2)}:${lat.toFixed(3)}:${slowing ? 1 : 0}:${held ? 1 : 0}`;\n")
edit('src/control/balance/balance.ts', "      const { aim } = s.work;\n      if (!aim.on) return null;\n",
"      const { aim } = s.work;\n      { const g = globalThis as unknown as { dbgW?: string }; (s.state.plan as unknown as { dbgW?: unknown }).dbgW = g.dbgW; g.dbgW = ''; }\n      if (!aim.on) return null;\n")
