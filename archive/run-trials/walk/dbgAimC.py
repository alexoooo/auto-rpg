import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  ask.helped.force.setAll(0);\n  ask.helped.moment.setAll(0);\n  groundWrenchTo(b, R);\n}\n",
"""  ask.helped.force.setAll(0);
  ask.helped.moment.setAll(0);
  groundWrenchTo(b, R);
  { let pins = 0; for (let i = 0; i < n; i++) if (!Number.isNaN(pinned[i]!)) pins++; let sl = 0; for (let q = 0; q < CARRY.length; q++) sl = Math.max(sl, BOUNDED.x[nf + q]!);
    (globalThis as unknown as { dbgAim?: string }).dbgAim = `${ask.aim.centre.y.toFixed(1)},${(ask.aim.centre.y - miss[4]!).toFixed(1)},${pins},${bearing.length},${sl.toFixed(2)},${ask.aim.centre.x.toFixed(2)},${(ask.aim.centre.x - miss[3]!).toFixed(2)},${ask.aim.centre.z.toFixed(2)},${(ask.aim.centre.z - miss[5]!).toFixed(2)}`; }
}
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { aims?: unknown }).aims = (globalThis as unknown as { dbgAim?: string }).dbgAim;\n")])
