# A flying stance brakes (RUN_BRAKE) from the pace its stride was planned at (step.striding), not the order as it is now:
# an order mid-stride brakes from the next step planned. LEAN=1: the push's lean too (pushOf).
import io, os
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const slowing = Math.max(u.x * hx + u.z * hz - (goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0), 0);"
b="  const latched = flying ? s.state.step.striding ?? goal.walk : goal.walk;\n  const slowing = Math.max(u.x * hx + u.z * hz - (latched ? latched[0] * hx + latched[1] * hz : 0), 0);"
assert s.count(a)==1; s=s.replace(a,b)
if os.environ.get('LEAN'):
    a="  const walk = goal.walk;\n  const asked = walk ? hypot(walk[0], walk[1]) : 0;"
    b="  const walk = s.state.step.running ? s.state.step.striding ?? goal.walk : goal.walk;\n  const asked = walk ? hypot(walk[0], walk[1]) : 0;"
    assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
