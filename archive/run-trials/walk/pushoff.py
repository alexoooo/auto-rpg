import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
reps=[("  const shifts = phase === \"shift\" && !swing?.transfer;\n",
       "  const shifts = phase === \"shift\" && !swing?.transfer;\n  const runs = phase === \"swing\" && swing !== undefined && \"flies\" in swing && swing.flies !== undefined && !underway.flown;\n"),
      ("    if (going && walks && past === end && !rolled && floor > high && phase === \"swing\") foot.memory.rolled = end;\n    else if (rolled && past !== rolled && (shifts || down)) foot.memory.rolled = null;\n",
       "    if (runs) { if (going && !rolled) foot.memory.rolled = \"front\"; }\n    else if (going && walks && past === end && !rolled && floor > high && phase === \"swing\") foot.memory.rolled = end;\n    else if (rolled && past !== rolled && (shifts || down)) foot.memory.rolled = null;\n"),
      ("      const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, foot.memory.rolled, BALANCE_ANKLE_SPARE);\n",
       "      const sw = underway.phase === \"swing\" ? underway.swing : undefined;\n      const pushes = sw !== undefined && \"flies\" in sw && sw.flies !== undefined && !(underway as { flown?: boolean }).flown;\n      const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, pushes ? \"heel\" : foot.memory.rolled, BALANCE_ANKLE_SPARE);\n")]
for a,b in reps:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
