import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""      if (Math.abs(t) <= strength) continue;
      // The freedom's torque a force at the patch makes""",
"""      if (Math.abs(t) <= strength) continue;
      { const G = globalThis as unknown as { dbgEx?: string[] };
        (G.dbgEx ??= []).push(`${muscles.channels[i]!.name}:${Math.round(t)}|${Math.round(strength)}`); }
      // The freedom's torque a force at the patch makes"""),
])
edit('src/control/balance/balance.ts', [
("  state.plan.missed.copyFrom(reading.shortfall.force).subtractInPlace(state.helped.force);",
 "  state.plan.missed.copyFrom(reading.shortfall.force).subtractInPlace(state.helped.force);\n  { const G = globalThis as unknown as { dbgEx?: string[] }; (state.plan as unknown as { ex?: string }).ex = (G.dbgEx ?? []).join(\";\"); G.dbgEx = []; }"),
])
