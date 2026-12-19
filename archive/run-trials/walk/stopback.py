# A braking stance (slowing past 0.5 m/s) turns the body's pitch back K times as hard (momentumOwed's push).
import io, os
k=os.environ['K']; p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const back = sprung ? -momentumOwed(s, goal, underway) / (RUN_MOMENTUM.seconds"
b="  const back = sprung ? -(slowing > 0.5 ? %s : 1) * momentumOwed(s, goal, underway) / (RUN_MOMENTUM.seconds" % k
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
