import io,sys
w = sys.argv[1]
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("  for (let i = 0; i < n; i++) known[6 + i] = inLimb[i] || work.fixed[i] ? NaN : work.accel[i]!;\n",
"""  for (let i = 0; i < n; i++) known[6 + i] = inLimb[i] || work.fixed[i] ? NaN : work.accel[i]!;
  if (CONTACT && !assist?.on) for (let i = 0; i < n; i++) if (SPINE.test(muscles.channels[i]!.name) && !work.fixed[i]) known[6 + i] = NaN;
""")
ed("    if (ask.pitch.on) rows = pitchRow(b, rows, R, ask);\n    const newton = rows;",
"""    if (ask.pitch.on) rows = pitchRow(b, rows, R, ask);
    for (let i = 0; i < n; i++) {
      if (!SPINE.test(muscles.channels[i]!.name) || work.fixed[i]) continue;
      const at = openRow(b, rows++, work.accel[i]!, %s);
      A[at + 6 + i] = 1;
    }
    const newton = rows;""" % w)
ed("const NEWTON = 1e6;", "const NEWTON = 1e6;\nconst SPINE = /^(lumbar|thoracic) rotation/;")
io.open(p,'w',encoding='utf8',newline='').write(s)
