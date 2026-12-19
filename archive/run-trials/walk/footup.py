# The held flying foot H m higher (after holdearly3): it lands later in the flight's descent.
import io, os
h=os.environ['H']; p='src/control/balance/swing.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="c.y - below - LATE_DESCENT * late, c.z"
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,"c.y - below - LATE_DESCENT * late + %s, c.z" % h))
