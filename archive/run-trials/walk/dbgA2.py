import io
# Debug: every channel within 2 degrees of its range's end (plan.limits): name, which end, its speed, its delivered torque.
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  // The commands: every freedom but a pushed one.\n"
assert s.count(a)==1
s=s.replace(a,"""  { const at: string[] = [];
    for (let i = 0; i < n; i++) { const ch = muscles.channels[i]!; const spec = ch.dof.spec as unknown as { min?: { value: number }; max?: { value: number } }; if (!spec.min || !spec.max) continue;
      const angle = muscles.angle(i); const end = angle <= spec.min.value + 0.035 ? "min" : angle >= spec.max.value - 0.035 ? "max" : null;
      if (end) at.push(`${ch.name}:${end}:${angle.toFixed(2)}:${muscles.speed(i).toFixed(1)}:${muscles.pulled[i]!.toFixed(0)}:${b.stopped[i] ? "S" : b.inLimb[i] ? "L" : "-"}:${b.torque[i]!.toFixed(0)}`); }
    (globalThis as unknown as { dbgA?: string }).dbgA = at.join("|"); }
"""+a)
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
s=s.replace(a,a+"  (s.state.plan as unknown as { limits?: unknown }).limits = (globalThis as unknown as { dbgA?: string }).dbgA;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
