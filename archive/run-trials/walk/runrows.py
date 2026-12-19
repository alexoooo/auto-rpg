import io,sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
R="(globalThis as unknown as { dbgRun?: boolean }).dbgRun"
mode=sys.argv[1]
if mode=="exact":
    edit('src/control/solve.ts', [("r < 3 && bearing.length ? 1e4 : NEWTON", "r < 3 && bearing.length && !%s ? 1e4 : NEWTON" % R)])
else:
    edit('src/control/solve.ts', [("    const at = openRow(b, rows++, k === 0 ? spin.x : k === 1 ? spin.y : spin.z, WEIGHT.aim);",
      "    const at = openRow(b, rows++, k === 0 ? spin.x : k === 1 ? spin.y : spin.z, %s ? 1e-2 : WEIGHT.aim);" % R)])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n", "  (globalThis as unknown as { dbgRun?: boolean }).dbgRun = s.state.step.running;\n  holdBalance(s, carried.balance, e);\n")])
