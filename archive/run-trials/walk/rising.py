import io, sys
X = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', """  const dz = walk[1] - pace[1];
  let rate = accel;
""", """  const dz = walk[1] - pace[1];
  const rising = (s.work.stepTuning as any).rising as number | undefined;
  let rate = rising !== undefined && hypot(walk[0], walk[1]) > hypot(pace[0], pace[1]) ? rising : accel;
""")
edit('src/skills/locomotion/run/index.ts', "const FLYING = { ...STRIDE_PUSH, flies: true } as const;",
     "const FLYING = { ...STRIDE_PUSH, flies: true, rising: " + X + " } as const;")
