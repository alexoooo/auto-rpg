import io
# Debug: the bearing limb's hip and ankle channels in a flying stance (plan.hip: per channel name:torque|strength|angle deg|deg to min|deg to max).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  if (ask.within) for (const limb of bearing) {\n",
"""  if (ask.within && bearing.length === 1) { const G = globalThis as unknown as { dbgHip?: string };
    const ks = [...bearing[0]!.memory.channels].filter(i => /^(hip|ankle)/.test(muscles.channels[i]!.name));
    G.dbgHip = ks.map(i => { const sp = muscles.channels[i]!.dof.spec; const a = muscles.angle(i); const t = b.torque[i]!;
      return `${muscles.channels[i]!.name.replace(/^(\\w)\\w*\\.\\w+ (\\w{3}).*$/, "$1$2")}:${Math.round(t)}|${Math.round(muscles.strength(i, t >= 0 ? 1 : -1))}|${Math.round(a * 57.3)}|${Math.round(57.3 * (a - sp.min.value))}|${Math.round(57.3 * (sp.max.value - a))}`; }).join(";"); }
  if (ask.within) for (const limb of bearing) {
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { hip?: unknown }).hip = (globalThis as unknown as { dbgHip?: string }).dbgHip;\n  (globalThis as unknown as { dbgHip?: string }).dbgHip = \"\";\n")])
