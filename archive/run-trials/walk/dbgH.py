import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("    let t: Float64Array = TASK6;\n",
 "    let t: Float64Array = TASK6;\n    { const G = globalThis as unknown as { dbgH?: string }; G.dbgH = (G.dbgH ?? \"\") + `${limb.memory.channels[0]}:${Array.from(TASK6).map((v) => v.toFixed(1)).join(\",\")}|`; }\n"),
("  const base = baseRows(b, muscles, work, ask);\n",
 "  (globalThis as unknown as { dbgH?: string }).dbgH = \"\";\n  const base = baseRows(b, muscles, work, ask);\n"),
])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { residual?: unknown }).residual = (globalThis as unknown as { dbgH?: string }).dbgH;\n")])
