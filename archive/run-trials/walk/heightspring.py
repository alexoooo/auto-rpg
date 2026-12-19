import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const length = Math.hypot(dx, r.y, dz);
  const rate = (dx * u.x + r.y * u.y + dz * u.z) / length;"""
b="""  const length = r.y;
  const rate = u.y;"""
assert s.count(a)==1; s=s.replace(a,b)
a="  const along = Math.max(force, 0) / length;"
assert s.count(a)==1
io.open(p,'w',encoding='utf8',newline='').write(s)
