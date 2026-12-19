import io
# Debug: each bearing limb's hip, knee and ankle torque as the solve gives it, over its strength that way, and its speed (plan.torques).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  { const parts: string[] = [];
    for (const limb of bearing) for (const i of limb.memory.channels) { const name = muscles.channels[i]!.name; if (!/^(hip|knee|ankle)/.test(name)) continue;
      const t = b.torque[i]!; parts.push(`${name}:${(t / muscles.strength(i, t >= 0 ? 1 : -1)).toFixed(2)}:${t.toFixed(0)}:${muscles.speed(i).toFixed(1)}:${muscles.pulled[i]!.toFixed(0)}:${muscles.ceiling[i]!.toFixed(0)}`); }
    (globalThis as unknown as { dbgT?: string }).dbgT = parts.join("|"); }
  // The commands: every freedom but a pushed one.
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { torques?: unknown }).torques = (globalThis as unknown as { dbgT?: string }).dbgT;\n")])
