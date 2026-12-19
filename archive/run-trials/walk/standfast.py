import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', """  reading.place.set(gx, 0, gz);
  return [gain.error * (gx - r.x) - gain.rate * u.x, gain.error * (gz - r.z) - gain.rate * u.z];
}""", """  reading.place.set(gx, 0, gz);
  const held = stepTuning.flies === true ? damping(1 / (seconds.across * """ + K + """), s.work.dt) : gain;
  return [held.error * (gx - r.x) - held.rate * u.x, held.error * (gz - r.z) - held.rate * u.z];
}""")
