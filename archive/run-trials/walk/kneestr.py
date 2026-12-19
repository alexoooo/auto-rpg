import io
# Debug: the knee's commanded over strength share in a flying stance, on the plan for the trace (plan.knee: cmd|strength).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  if (ask.within) for (const limb of bearing) {\n",
"""  if (ask.within && bearing.length === 1) { const G = globalThis as unknown as { dbgKnee?: string };
    const ks = [...bearing[0]!.memory.channels].filter(i => /knee/.test(muscles.channels[i]!.name));
    G.dbgKnee = ks.map(i => `${Math.round(b.torque[i]!)}|${Math.round(muscles.strength(i, b.torque[i]! >= 0 ? 1 : -1))}|${Math.round(muscles.angle(i) * 57.3)}`).join(";"); }
  if (ask.within) for (const limb of bearing) {
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { knee?: unknown }).knee = (globalThis as unknown as { dbgKnee?: string }).dbgKnee;\n  (globalThis as unknown as { dbgKnee?: string }).dbgKnee = \"\";\n")])
