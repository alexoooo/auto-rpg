import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a,s.count(a))
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
G="(globalThis as unknown as { dbgC?: boolean }).dbgC"
edit('src/control/solve.ts',[
 ("bearsNow(limb) || !%s ? WEIGHT.foot : 0.1)" % G,
  "bearsNow(limb) || !%s ? WEIGHT.foot : (work.rows ? work.rows[r]!.length === 1 && work.rows[r]![0]![0] === 4 : r === 4) ? 3 : 0.1)" % G),
 ("  const { spin, centre } = ask.aim;\n", "  const { spin, centre } = ask.aim;\n  (globalThis as unknown as { dbgCy?: number }).dbgCy = centre.y;\n"),
 ("""    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
  }
  if (bearsNow(limb) && %s) {""" % G,
"""    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
    if (%s && !bearsNow(limb) && (work.rows ? work.rows[r]!.length === 1 && work.rows[r]![0]![0] === 4 : r === 4)) {
      const mass = R.mass[3]![3]!;
      for (let c = 0; c < 6; c++) A[at + c] = A[at + c]! - R.mass[4]![c]! / mass;
      for (let i = 0; i < b.count; i++) A[at + 6 + i] = A[at + 6 + i]! - R.coupling[4]![i]! / mass;
      b.y[rows - 1] = b.y[rows - 1]! - ((globalThis as unknown as { dbgCy?: number }).dbgCy! - R.bias[4]! / mass);
    }
  }
  if (bearsNow(limb) && %s) {""" % (G, G)),
])
edit('src/control/balance/carry.ts',[
 ("  aimRoot(s, heading, carried.planned, carried.height, e, carried.lean);\n",
  "  const pv = s.state.plan.velocity;\n  const fwd = !s.state.step.running ? 0.05 * (pv.x * sin(heading) + pv.z * cos(heading)) : 0;\n  aimRoot(s, heading, carried.planned, carried.height, e, carried.lean - fwd);\n"),
])
edit('src/control/balance/tuning.ts',[("  seconds: 0.3,\n  lift: 0.05,\n  width: 0.2,\n  longest: 0.8,\n  reserve: 0.9,\n  effort: 0.5,\n  clearance: 0.03,\n  accel: 2,", "  seconds: 0.3,\n  lift: 0.05,\n  width: 0.2,\n  longest: 0.8,\n  reserve: 0.9,\n  effort: 0.5,\n  clearance: 0.03,\n  accel: 3,")])
