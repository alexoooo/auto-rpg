# The fast row's hold on the current swing: a flying swing held at its landing from tau >= k of its way, flown or not
# (only the hold; its landing as before).
import io, sys
k = sys.argv[1]
p='src/control/balance/swing.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  if (held) {\n"
assert s.count(a)==1
s=s.replace(a,"  if (held || flies && tau >= %s) {\n" % k)
io.open(p,'w',encoding='utf8',newline='').write(s)
