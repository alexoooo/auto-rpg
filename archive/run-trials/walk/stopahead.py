# A stop's held flying landing X m further ahead a m/s its speed goes past the pace asked, past the swing's clamp.
import io, os
x=os.environ['X']; p='src/control/balance/swing.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach);"
b=a[:-1]+"\n      + %s * Math.max(speed - (ask ? ask[0] * hx + ask[1] * hz : 0), 0);" % x
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
