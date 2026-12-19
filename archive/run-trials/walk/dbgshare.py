import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""      share(b.force, b.moment);
""", """      share(b.force, b.moment);
      if (ask.pitch.on) { const ax = ask.pitch.axis; const G = globalThis as unknown as { dbgShare?: string };
        G.dbgShare = [b.moment.x * ax.x + b.moment.z * ax.z, b.missed.moment.x * ax.x + b.missed.moment.z * ax.z, b.force.y, b.missed.force.y].map((q) => q.toFixed(1)).join("|"); }
"""),
])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { share?: unknown }).share = (globalThis as unknown as { dbgShare?: string }).dbgShare;\n  (globalThis as unknown as { dbgShare?: string }).dbgShare = \"\";\n")]),
