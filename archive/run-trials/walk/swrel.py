import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
G="(globalThis as unknown as { dbgCy?: number })"
edit('src/control/solve.ts',[
("  const { spin, centre } = ask.aim;\n", "  const { spin, centre } = ask.aim;\n  %s.dbgCy = centre.y;\n" % G),
("""    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
  }
  if (bearsNow(limb)) {""",
"""    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
    if (!bearsNow(limb) && (work.rows ? work.rows[r]!.length === 1 && work.rows[r]![0]![0] === 4 : r === 4)) {
      const mass = R.mass[3]![3]!;
      for (let c = 0; c < 6; c++) A[at + c] = A[at + c]! - R.mass[4]![c]! / mass;
      for (let i = 0; i < b.count; i++) A[at + 6 + i] = A[at + 6 + i]! - R.coupling[4]![i]! / mass;
      b.y[rows - 1] = b.y[rows - 1]! - (%s.dbgCy! - R.bias[4]! / mass);
    }
  }
  if (bearsNow(limb)) {""" % G),
])
