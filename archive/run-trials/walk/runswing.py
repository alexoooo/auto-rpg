import io,sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
mode=sys.argv[1]
reps=[("r < 3 ? 1e4 : NEWTON", "r < 3 && bearing.length ? 1e4 : NEWTON")]
if mode=="swing":
    reps.append(("bearsNow(limb) ? WEIGHT.foot : 0.1)", "bearsNow(limb) ? WEIGHT.foot : (globalThis as unknown as { dbgRun?: boolean }).dbgRun ? 1 : 0.1)"))
edit('src/control/solve.ts', reps)
if mode=="swing":
    edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n", "  (globalThis as unknown as { dbgRun?: boolean }).dbgRun = s.state.step.running;\n  holdBalance(s, carried.balance, e);\n")])
