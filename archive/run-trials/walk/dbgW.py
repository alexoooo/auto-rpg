import io
# Debug: each swinging limb's hip and knee flexion torque over its strength that way, and its speed (plan.dbgW).
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a)
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/solve.ts', "  // The commands: every freedom but a pushed one.\n",
"""  { const parts: string[] = [];
    for (const limb of ask.limbs) { if (bearsNow(limb)) continue; for (const i of limb.memory.channels) { const name = muscles.channels[i]!.name; if (!/^(hip|knee)\\.\\w+ flexion/.test(name)) continue;
      const t = b.torque[i]!; parts.push(`${name}:${(t / muscles.strength(i, t >= 0 ? 1 : -1)).toFixed(2)}:${t.toFixed(0)}:${muscles.speed(i).toFixed(1)}`); } }
    (globalThis as unknown as { dbgW?: string }).dbgW = parts.join("|"); }
  // The commands: every freedom but a pushed one.
""")
edit('src/control/balance/balance.ts', "      const { aim } = s.work;\n      if (!aim.on) return null;\n",
"      const { aim } = s.work;\n      { const g = globalThis as unknown as { dbgW?: string }; (s.state.plan as unknown as { dbgW?: unknown }).dbgW = (aim.on ? '' : 'OFF ') + g.dbgW; g.dbgW = 'stale'; }\n      if (!aim.on) return null;\n")
