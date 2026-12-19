# A flying stance plans no more braking along its heading than C m/s^2 (the push's and the pitch's together).
import io, os
c=os.environ['C']; p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const az = sprung ? sprung.a[2] + back * cos(goal.heading) : walkZ;\n"
b=a+"""  const along = ax * hx + az * hz;
  const cut = sprung && along < -%s ? -%s - along : 0;
  const ax2 = ax + cut * hx;
  const az2 = az + cut * hz;
""" % (c, c)
assert s.count(a)==1; s=s.replace(a,b)
a="  u.addInPlaceFromFloats((ax - m.x * over) * dt, (ay - m.y * over) * dt, (az - m.z * over) * dt);"
assert s.count(a)==1; s=s.replace(a,"  u.addInPlaceFromFloats((ax2 - m.x * over) * dt, (ay - m.y * over) * dt, (az2 - m.z * over) * dt);")
a="    plan.push.force.set(mass * ax, mass * (ay + gravityOf(s)), mass * az);"
assert s.count(a)==1; s=s.replace(a,"    plan.push.force.set(mass * ax2, mass * (ay + gravityOf(s)), mass * az2);")
a="  return [ax, ay, az];\n}\n\n/**\n * The bearing legs' push"
assert s.count(a)==1; s=s.replace(a,"  return [ax2, ay, az2];\n}\n\n/**\n * The bearing legs' push")
io.open(p,'w',encoding='utf8',newline='').write(s)
