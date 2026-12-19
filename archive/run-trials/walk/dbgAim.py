import io
# Debug: the first pass's root rows: each aim (spin x,y,z; centre x,y,z) and what that pass's solution gives of it, W up after it,
# and the wrench given up after the shortfall (given[4]) -> plan.aims.
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("""    while (holdStops(b, muscles)) solveRows(b, rows);
    groundWrenchTo(b, R);
""", """    while (holdStops(b, muscles)) solveRows(b, rows);
    groundWrenchTo(b, R);
    if (pass === 0) { const G = globalThis as unknown as { dbgAim?: string }; const N = b.size; const out: string[] = [];
      for (let r = 0; r < 6; r++) { let v = 0; for (let c = 0; c < N; c++) v += b.A[r * N + c]! * (Number.isNaN(known[c]!) ? x[c]! : known[c]!); out.push(`${b.y[r]!.toFixed(1)}/${v.toFixed(1)}`); }
      G.dbgAim = `${out.join(",")};${b.W[4]!.toFixed(0)};${bearing.length}`; }
    if (pass === 1) { const G = globalThis as unknown as { dbgAim?: string }; G.dbgAim += `;${b.given[4]!.toFixed(0)};${rootToWrench ? 1 : 0}`; }
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { aims?: unknown }).aims = (globalThis as unknown as { dbgAim?: string }).dbgAim;\n")])
