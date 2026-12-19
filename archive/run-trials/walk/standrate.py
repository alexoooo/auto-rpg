import io, sys
K, V = sys.argv[1], sys.argv[2]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', """  reading.place.set(gx, 0, gz);
  return [gain.error * (gx - r.x) - gain.rate * u.x, gain.error * (gz - r.z) - gain.rate * u.z];
}""", """  reading.place.set(gx, 0, gz);
  const rate = stepTuning.flies === true && hypot(u.x, u.z) > """ + V + """ ? gain.rate * """ + K + """ : gain.rate;
  return [gain.error * (gx - r.x) - rate * u.x, gain.error * (gz - r.z) - rate * u.z];
}""")
