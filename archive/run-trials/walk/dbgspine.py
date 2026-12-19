import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  { const G = globalThis as unknown as { dbgSpine?: number[] | null };
    const ids: number[] = []; for (let i = 0; i < n; i++) if (/^(lumbar|thoracic) /.test(muscles.channels[i]!.name)) ids.push(i);
    G.dbgSpine = (ask as unknown as { within?: boolean }).within ? ids.flatMap(i => { const sp = muscles.channels[i]!.dof.spec; const t = b.torque[i]!;
      return [Math.round(t), Math.round(muscles.pulled[i]!), Math.round(muscles.strength(i, t >= 0 ? 1 : -1)),
        Math.round(57.3 * Math.min(muscles.angle(i) - sp.min.value, sp.max.value - muscles.angle(i)))]; }) : null; }
  // The commands: every freedom but a pushed one.
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { spine?: unknown }).spine = (globalThis as unknown as { dbgSpine?: unknown }).dbgSpine;\n")])
