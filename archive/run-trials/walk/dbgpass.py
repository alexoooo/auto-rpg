import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""    let clipped = false;
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || b.carries[i] || b.stopped[i]) continue;
      const t = b.torque[i]!;
      const sense = t >= 0 ? 1 : -1;
      const strength = muscles.strength(i, sense);
      if (Math.abs(t) > strength) {
        pinned[i] = sense * strength;
        clipped = true;
      }
    }
    if (!clipped || last) break;""",
"""    let clipped = false;
    let dbgN = 0, dbgE = 0; const dbgNames: string[] = [];
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || b.carries[i] || b.stopped[i]) continue;
      const t = b.torque[i]!;
      const sense = t >= 0 ? 1 : -1;
      const strength = muscles.strength(i, sense);
      if (Math.abs(t) > strength) {
        pinned[i] = sense * strength;
        clipped = true;
        dbgN++; dbgE += Math.abs(t) - strength; if (dbgNames.length < 3) dbgNames.push(muscles.channels[i]!.name.replace(/ .*$/, "").slice(0, 5) + Math.round(Math.abs(t) - strength));
      }
    }
    if (!clipped || last) (globalThis as unknown as { dbgPass?: string }).dbgPass = `${pass}|${clipped ? dbgN : 0}|${clipped ? Math.round(dbgE) : 0}|${clipped ? dbgNames.join(",") : ""}`;
    if (!clipped || last) break;"""),
])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { pass?: unknown }).pass = (globalThis as unknown as { dbgPass?: string }).dbgPass;\n")])
