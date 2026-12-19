import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  if ((ask as unknown as { within?: boolean }).within) for (const limb of bearing) {\n",
"""  if ((ask as unknown as { within?: boolean }).within) (globalThis as unknown as { dbgPull?: unknown }).dbgPull = bearing.length !== 1 ? null : [muscles.channels[bearing[0]!.memory.channels[0]!]!.name.includes("left") ? 0 : 1,
    ...[...bearing[0]!.memory.channels].flatMap(i => [Math.round(b.torque[i]!), Math.round(muscles.pulled[i]!),
      Math.round(muscles.strength(i, b.torque[i]! >= 0 ? 1 : -1)),
      Math.round(57.3 * (muscles.angle(i) - muscles.channels[i]!.dof.spec.min.value)),
      Math.round(57.3 * (muscles.channels[i]!.dof.spec.max.value - muscles.angle(i)))])];
  if ((ask as unknown as { within?: boolean }).within) for (const limb of bearing) {
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { pull?: unknown }).pull = (globalThis as unknown as { dbgPull?: unknown }).dbgPull;\n  (globalThis as unknown as { dbgPull?: unknown }).dbgPull = null;\n")])
