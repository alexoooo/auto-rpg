import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const dx = r.x - sole.middle.x;
  const dz = r.z - sole.middle.z;""","""  // From the point of the sole under the centre, heel to front: a foot left behind bears on its front.
  const heel = sole.ends.heel.middle;
  const front = sole.ends.front.middle;
  const hx = front.x - heel.x;
  const hz = front.z - heel.z;
  const along = Math.min(Math.max(((r.x - heel.x) * hx + (r.z - heel.z) * hz) / (hx * hx + hz * hz), 0), 1);
  const dx = r.x - (heel.x + along * hx);
  const dz = r.z - (heel.z + along * hz);""")
rep("""  const along = Math.max(force, 0) / length;
  return { a: [along * dx, along * r.y, along * dz]""","""  const pull = Math.max(force, 0) / length;
  return { a: [pull * dx, pull * r.y, pull * dz]""")
io.open(p,'w',encoding='utf8',newline='').write(s)
