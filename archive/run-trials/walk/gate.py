import io,sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b,n in reps:
        assert s.count(a)==n, (p,a,s.count(a))
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
G="(globalThis as unknown as { dbgC?: boolean }).dbgC"
run = sys.argv[1]=="walkonly"
cond = "CONTACT && !assist?.on" + (" && !(globalThis as unknown as { dbgRun?: boolean }).dbgRun" if run else "")
edit('src/control/solve.ts',[
 ("  if (CONTACT && !assist?.on) for (let i = 0; i < n;", "  %s = %s;\n  if (%s) for (let i = 0; i < n;" % (G, cond, G), 1),
 ("  if (CONTACT && !assist?.on) {\n", "  if (%s) {\n" % G, 1),
 ("bearsNow(limb) ? WEIGHT.foot : 0.1)", "bearsNow(limb) || !%s ? WEIGHT.foot : 0.1)" % G, 1),
 ("  if (bearsNow(limb)) {\n    TASK6[0]", "  if (bearsNow(limb) && %s) {\n    TASK6[0]" % G, 1),
 ("CONTACT ? 0.8 : GROUND_FRICTION", "%s ? 0.8 : GROUND_FRICTION" % G, 1),
 ("+ DAMPING + HELD_DAMP[unknown[i]!]!", "+ DAMPING + (%s ? HELD_DAMP[unknown[i]!]! : 0)" % G, 1),
])
if run:
    edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n", "  (globalThis as unknown as { dbgRun?: boolean }).dbgRun = s.state.step.running;\n  holdBalance(s, carried.balance, e);\n", 1)])
