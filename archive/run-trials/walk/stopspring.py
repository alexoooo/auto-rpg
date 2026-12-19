# A stop's stance bounces K s longer a m/s it goes past the pace asked (over).
import io, os
k=os.environ['K']; p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="RUN_SPRING.quicker * Math.max(hypot(u.x, u.z) - RUN_SPRING.from, 0));"
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a, "RUN_SPRING.quicker * Math.max(hypot(u.x, u.z) - RUN_SPRING.from, 0) + %s * over);" % k))
