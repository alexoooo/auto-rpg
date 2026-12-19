import io
# Debug: the one bearing limb's point, its solved linear acceleration less its task's (the rows' residual, m/s^2, world), and its
# freedoms asked ahead (name:ask), left on the plan (plan.residual).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  { const G = globalThis as unknown as { dbgSw?: string }; G.dbgSw = "";
    const sw = ask.limbs.find((l) => l.task.on && !bearsNow(l)); if (bearing.length === 1 && sw) { const limb = sw; const { at } = limb.work; const channels = limb.memory.channels; const stem = limb.stem; const m = channels.length; const s = stem.length;
      jacobianTo(channels, at, muscles, b.J); if (s) jacobianTo(stem, at, muscles, b.S); muscles.dynamics.driftToRef(limb.segment, at, b.lin, b.ang);
      const p0 = R.centre; const r = [at.x - p0[0]!, at.y - p0[1]!, at.z - p0[2]!]; const al = [x[0]!, x[1]!, x[2]!];
      const acc = [x[3]! + al[1]! * r[2]! - al[2]! * r[1]!, x[4]! + al[2]! * r[0]! - al[0]! * r[2]!, x[5]! + al[0]! * r[1]! - al[1]! * r[0]!];
      for (let d = 0; d < 3; d++) { for (let c = 0; c < m; c++) acc[d] += b.J[(3 + d) * m + c]! * x[6 + channels[c]!]!; for (let c = 0; c < s; c++) acc[d] += b.S[(3 + d) * s + c]! * x[6 + stem[c]!]!; }
      const res = [acc[0]! + b.lin.x - limb.task.linear.x, acc[1]! + b.lin.y - limb.task.linear.y, acc[2]! + b.lin.z - limb.task.linear.z];
      const ahead: string[] = []; for (let c = 0; c < m; c++) if (!Number.isNaN(limb.work.ahead[c]!)) ahead.push(`${muscles.channels[channels[c]!]!.name.split(" ")[0]!.split(".")[0]}:${limb.work.ahead[c]!.toFixed(0)}`);
      G.dbgSw = `${res.map((v) => v.toFixed(1)).join(",")};${limb.task.linear.x.toFixed(1)},${limb.task.linear.y.toFixed(1)},${limb.task.linear.z.toFixed(1)};${ahead.join(",")};${limb.work.rows ? limb.work.rows.length : 6}`; } }
  // The commands: every freedom but a pushed one.
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { swing?: unknown }).swing = (globalThis as unknown as { dbgSw?: string }).dbgSw;\n")])
