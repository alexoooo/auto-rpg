import io, sys
rate, most = sys.argv[1], sys.argv[2]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const ax = sprung ? sprung.a[0] + back * Math.sin(goal.heading) : walkX;"
b="""  const hx = Math.sin(goal.heading), hz = Math.cos(goal.heading);
  const asked = goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0;
  const drive = sprung ? Math.min(Math.max(RUN_DRIVE.rate * (asked - (u.x * hx + u.z * hz)), -RUN_DRIVE.most), RUN_DRIVE.most) : 0;
  const ax = sprung ? sprung.a[0] + (back + drive) * hx : walkX;"""
assert s.count(a)==1; s=s.replace(a,b)
a="  const az = sprung ? sprung.a[2] + back * Math.cos(goal.heading) : walkZ;"
b="  const az = sprung ? sprung.a[2] + (back + drive) * hz : walkZ;"
assert s.count(a)==1; s=s.replace(a,b)
a="const RUN_SPRING ="
b=f"const RUN_DRIVE = {{ rate: {rate}, most: {most} }};\n" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
