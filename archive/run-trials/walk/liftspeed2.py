# Every step lifts for the faster of its pace and the body's own speed: a stop's steps, the pace 0, still swing at speed.
import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="      lift: liftAt(tuning, hypot(walk[0], walk[1])),\n"
assert s.count(a)==2
s=s.replace(a,"      lift: liftAt(tuning, Math.max(hypot(walk[0], walk[1]), hypot(velocity.x, velocity.z))),\n")
a="      lift: liftAt(tuning, p),\n"
assert s.count(a)==1
s=s.replace(a,"      lift: liftAt(tuning, Math.max(p, hypot(velocity.x, velocity.z))),\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
