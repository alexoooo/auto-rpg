import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  for (let i = 0; i < n; i++) work.accel[i] = x[6 + i]!;\n",
"""  for (let i = 0; i < n; i++) work.accel[i] = x[6 + i]!;
  { const G = globalThis as unknown as { dbgAcc?: { x: number[]; v: number[] } | null; dbgAccOut?: string; dbgDt?: number };
    const dt = G.dbgDt ?? 0.01; const v = Array.from({ length: n }, (_, i) => muscles.speed(i));
    if (G.dbgAcc) {
      const gaps = v.map((s, i) => [i, (s - G.dbgAcc!.v[i]!) / dt - G.dbgAcc!.x[i]!, G.dbgAcc!.x[i]!] as const)
        .sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])).slice(0, 4);
      G.dbgAccOut = gaps.map(([i, g, f]) => `${muscles.channels[i]!.name.replace(/ (flexion|abduction|internal rotation|dorsiflexion|inversion|.*)$/,
        (m) => m.slice(0, 4))}:${g.toFixed(0)}/${f.toFixed(0)}@${(Math.min(muscles.angle(i) - muscles.channels[i]!.dof.spec.min.value, muscles.channels[i]!.dof.spec.max.value - muscles.angle(i)) * 57.3).toFixed(0)}`).join(";");
    } else G.dbgAccOut = "";
    G.dbgAcc = { x: Array.from({ length: n }, (_, i) => x[6 + i]!), v }; }
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { acc?: unknown }).acc = (globalThis as unknown as { dbgAccOut?: string }).dbgAccOut;\n  (globalThis as unknown as { dbgDt?: number }).dbgDt = s.work.dt;\n")])
