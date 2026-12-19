import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/goal.ts', [("  readonly flies?: number;\n",
  "  readonly flies?: number;\n  /** A flying step's speed to gain over it, m/s along the heading: the pace it goes for less the body's as planned. */\n  readonly gains?: number;\n")])
edit('src/control/balance/step.ts', [("      flies: r,\n", "      flies: r,\n      gains: goes - v,\n")])
edit('src/control/balance/swing.ts', [("hz) * (st.plan.bounce ?? 0.25) / 2, 0), 0.5 * l0);",
  "hz) * (st.plan.bounce ?? 0.25) / 2 - " + k + " * (swing.gains ?? 0), 0), 0.5 * l0);")])
