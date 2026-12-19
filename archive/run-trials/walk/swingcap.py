import io,sys
cap=sys.argv[1]
p='src/control/balance/swing.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="""  task.linear.set(accel.x + gain.error * (path.x - sole.x) + gain.rate * (along.x - task.linear.x),
    accel.y + gain.error * (path.y - sole.y) + gain.rate * (along.y - task.linear.y),
    accel.z + gain.error * (path.z - sole.z) + gain.rate * (along.z - task.linear.z));
"""
assert s.count(a)==1
s=s.replace(a,"""  const cx = gain.error * (path.x - sole.x) + gain.rate * (along.x - task.linear.x);
  const cy = gain.error * (path.y - sole.y) + gain.rate * (along.y - task.linear.y);
  const cz = gain.error * (path.z - sole.z) + gain.rate * (along.z - task.linear.z);
  const catchUp = Math.min(1, %s / (Math.hypot(cx, cy, cz) || 1));
  task.linear.set(accel.x + cx * catchUp, accel.y + cy * catchUp, accel.z + cz * catchUp);
""" % cap)
io.open(p,'w',encoding='utf8',newline='').write(s)
