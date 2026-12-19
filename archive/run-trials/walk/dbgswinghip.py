import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("""    if (!clipped || last) break;
  }
""", """    if (!clipped || last) break;
  }
  { const G = globalThis as unknown as { dbgLegs?: string }; const ks: number[] = [];
    for (let i = 0; i < n; i++) if (/^(hip|knee)/.test(muscles.channels[i]!.name)) ks.push(i);
    G.dbgLegs = ks.map(i => { const t = Number.isNaN(pinned[i]!) ? b.torque[i]! : pinned[i]!; const a = muscles.angle(i);
      return `${muscles.channels[i]!.name}:${Math.round(t)}|${Math.round(muscles.strength(i, t >= 0 ? 1 : -1))}|${Math.round(a * 57.3)}`; }).join(";"); }
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { legs?: unknown }).legs = (globalThis as unknown as { dbgLegs?: string }).dbgLegs;\n")])
