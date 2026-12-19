import io, sys
k, within = sys.argv[1], sys.argv[2]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', """  const ramp = tuning.push !== undefined && p < v && v - p < RUN_BRAKE.within ? Math.max(pushed, RUN_BRAKE.least) : pushed;
  return Math.min(Math.max(p, v - ramp * seconds), v + ramp * seconds);""", """  const floored = tuning.push !== undefined && p < v && v - p < RUN_BRAKE.within;
  const ramp = floored ? Math.max(pushed, RUN_BRAKE.least) : pushed;
  return Math.min(Math.max(p, v - ramp * seconds, floored ? v - """ + k + """ * (v - p) : p), v + ramp * seconds);""")
if within != '2':
    edit('src/control/balance/tuning.ts', "damping: 0.1, within: 2, least: 6 }", "damping: 0.1, within: " + within + ", least: 6 }")
