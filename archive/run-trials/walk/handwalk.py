# The flying stride hands the body to the walk once the walk's steps can slow it: its reachable pace E m/s or more below the
# body's along the way (in place of RUN_BRAKE.past).
import io, os
E=os.environ.get('E','0')
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="        && (along > top + RUN_BRAKE.past || wanted > top);"
assert s.count(a)==1
s=s.replace(a,"        && (wanted > top || along > top && !(reach !== null && reach[0] * wx + reach[1] * wz <= along - %s));" % E)
io.open(p,'w',encoding='utf8',newline='').write(s)
