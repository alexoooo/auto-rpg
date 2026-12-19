import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  activeSet(w2, n2, total);\n  for (let j = 0; j < nf; j++) cw.x[j] = w2.x[j]!;\n",
"""  activeSet(w2, n2, total);
  for (let j = 0; j < nf; j++) cw.x[j] = w2.x[j]!;
  { const names = ["press", "friction", "friction", "copAcross", "copAlong", "twist", "twist", "twist", "twist", "friction", "friction", "copAcross", "copAlong", "twist", "twist", "twist", "twist", "ankle", "ankle", "ankle", "ankle"];
    const act: string[] = [];
    for (let l = 0; l < total; l++) { let v = w2.d[l]!; let nn = Math.abs(w2.d[l]!); for (let j = 0; j < n2; j++) { v += w2.C[l * n2 + j]! * w2.x[j]!; nn += Math.abs(w2.C[l * n2 + j]! * w2.x[j]!); }
      if (v <= 1e-6 * (1 + nn)) act.push(l < limits ? `${Math.floor(l / 21)}${names[l % 21]}` : `t${muscles.channels[CARRY[Math.floor((l - limits) / 3)]!]!.name.replace(/ /g, "")}${(l - limits) % 3}`); }
    (globalThis as unknown as { dbgAct?: string }).dbgAct = act.join(" "); }
""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"  holdBalance(s, carried.balance, e);\n  (s.state.plan as unknown as { act?: unknown }).act = (globalThis as unknown as { dbgAct?: string }).dbgAct;\n")])
